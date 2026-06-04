import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { randomBytes } from 'node:crypto';
import { AuthError } from '@hukukos/core';
import { ok, err, type Result } from '@hukukos/core';

export interface AccessTokenClaims extends JWTPayload {
  sub: string;
  role: string;
  email: string;
}

export interface RefreshTokenClaims extends JWTPayload {
  sub: string;
  /** jti is required to look up the persisted refresh token. */
  jti: string;
}

export interface JwtConfig {
  accessTokenSecret: string;
  refreshTokenSecret: string;
  accessTokenTtl: string; // e.g. "15m"
  refreshTokenTtl: string; // e.g. "7d"
  issuer?: string;
  audience?: string;
}

const enc = new TextEncoder();

const keyFor = (secret: string): Uint8Array => {
  if (secret.length < 32) {
    throw new Error('JWT secret must be at least 32 characters.');
  }
  return enc.encode(secret);
};

export function createTokenService(config: JwtConfig) {
  const accessKey = keyFor(config.accessTokenSecret);
  const refreshKey = keyFor(config.refreshTokenSecret);
  const issuer = config.issuer ?? 'hukukos';
  const audience = config.audience ?? 'hukukos-api';

  return {
    async signAccessToken(claims: Omit<AccessTokenClaims, 'iat' | 'exp' | 'iss' | 'aud' | 'sub'> & { sub: string }): Promise<string> {
      const j = new SignJWT({ ...claims });
      j.setProtectedHeader({ alg: 'HS256', typ: 'JWT' });
      j.setIssuedAt();
      j.setExpirationTime(config.accessTokenTtl);
      j.setIssuer(issuer);
      j.setAudience(audience);
      j.setSubject(claims.sub);
      return j.sign(accessKey);
    },

    async verifyAccessToken(token: string): Promise<Result<AccessTokenClaims, AuthError>> {
      try {
        const { payload } = await jwtVerify<AccessTokenClaims>(token, accessKey, {
          issuer,
          audience,
          algorithms: ['HS256'],
        });
        if (typeof payload.sub !== 'string' || typeof payload.role !== 'string') {
          return err(new AuthError('Invalid access token claims'));
        }
        return ok(payload as AccessTokenClaims);
      } catch {
        return err(new AuthError('Invalid or expired access token'));
      }
    },

    async signRefreshToken(userId: string): Promise<{ token: string; jti: string; expiresAt: Date }> {
      const jti = randomBytes(16).toString('hex');
      const j = new SignJWT({ jti });
      j.setProtectedHeader({ alg: 'HS256', typ: 'JWT' });
      j.setIssuedAt();
      j.setExpirationTime(config.refreshTokenTtl);
      j.setIssuer(issuer);
      j.setAudience(audience);
      j.setSubject(userId);
      const token = await j.sign(refreshKey);
      const expiresAt = new Date(Date.now() + parseTtlMs(config.refreshTokenTtl));
      return { token, jti, expiresAt };
    },

    async verifyRefreshToken(token: string): Promise<Result<RefreshTokenClaims, AuthError>> {
      try {
        const { payload } = await jwtVerify<RefreshTokenClaims>(token, refreshKey, {
          issuer,
          audience,
          algorithms: ['HS256'],
        });
        if (typeof payload.sub !== 'string' || typeof payload.jti !== 'string') {
          return err(new AuthError('Invalid refresh token claims'));
        }
        return ok(payload as RefreshTokenClaims);
      } catch {
        return err(new AuthError('Invalid or expired refresh token'));
      }
    },
  };
}

export type TokenService = ReturnType<typeof createTokenService>;

const TTL_UNITS: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

function parseTtlMs(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl);
  if (!match || !match[1] || !match[2]) {
    throw new Error(`Invalid TTL: ${ttl}. Use e.g. "15m", "7d", "1h".`);
  }
  const value = parseInt(match[1], 10);
  const unit = TTL_UNITS[match[2]];
  if (unit === undefined) {
    throw new Error(`Invalid TTL unit in: ${ttl}`);
  }
  return value * unit;
}
