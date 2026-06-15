/**
 * Auth middleware (placeholder).
 *
 * Spec calls for an "auth middleware placeholder" — the production
 * implementation will verify a JWT against `@hukukos/auth` `TokenService`
 * and load the user from the database. For the v1 surface this scaffold
 * performs the structural checks and resolves the principal from headers
 * so the rest of the API can be exercised end-to-end.
 *
 * Required headers (placeholder mode):
 *   - `authorization: Bearer <jwt>` — present, but the token body is not
 *     cryptographically verified yet. Production MUST switch to
 *     `c.tokens.verifyAccessToken` once the user table is in place.
 *   - `x-user-id: <uuid>`
 *   - `x-user-role: <admin|lawyer|user|agent>`
 *   - `x-user-email: <email>`
 *
 * Public routes (`/health`, `/v1/docs/*`, `/v1/docs.json`) opt out by
 * using `req.routeOptions.config.public = true`.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AuthError } from '@hukukos/core';
import { hasPermission, type Permission, type Role } from '@hukukos/auth';
import {
  AUTH_HEADER,
  ORG_HEADER,
  USER_ID_HEADER,
  USER_ROLE_HEADER,
  USER_EMAIL_HEADER,
  type AuthenticatedUser,
} from './context.js';

const VALID_ROLES: ReadonlySet<Role> = new Set<Role>(['admin', 'lawyer', 'user', 'agent']);

export interface AuthConfig {
  /** When true, the placeholder headers are accepted without a JWT body. */
  placeholder: boolean;
}

declare module 'fastify' {
  interface FastifyContextConfig {
    public?: boolean;
    permission?: Permission;
  }
}

function isPublic(req: FastifyRequest): boolean {
  return req.routeOptions.config?.public === true;
}

function readHeader(req: FastifyRequest, name: string): string | undefined {
  const v = req.headers[name];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

function readUser(req: FastifyRequest): AuthenticatedUser {
  const auth = readHeader(req, AUTH_HEADER);
  if (!auth || !auth.toLowerCase().startsWith('bearer ')) {
    throw new AuthError('Missing or malformed Authorization header');
  }
  const id = readHeader(req, USER_ID_HEADER);
  const role = readHeader(req, USER_ROLE_HEADER) as Role | undefined;
  const email = readHeader(req, USER_EMAIL_HEADER);
  if (!id || !role || !email) {
    throw new AuthError(
      'Placeholder auth requires x-user-id, x-user-role, x-user-email headers',
    );
  }
  if (!VALID_ROLES.has(role)) {
    throw new AuthError(`Unknown role "${role}"`);
  }
  return { id, email, role };
}

export function registerAuth(app: FastifyInstance, _cfg: AuthConfig): void {
  app.addHook('onRequest', async (req) => {
    if (isPublic(req)) return;
    const user = readUser(req);
    req.requestContext = {
      requestId: req.requestContext?.requestId ?? '',
      startedAt: req.requestContext?.startedAt ?? Date.now(),
      user,
      organizationId: readHeader(req, ORG_HEADER) ?? null,
    };
  });
}

/** Convenience guard for routes that require a specific permission. */
export function requirePermission(permission: Permission) {
  return async (req: FastifyRequest): Promise<void> => {
    if (isPublic(req)) return;
    const u = req.requestContext.user;
    if (!u) throw new AuthError('Authentication required');
    if (!hasPermission(u.role, permission)) {
      // Map to a structured 403 — the global error handler will shape it.
      const err = new Error('Permission denied') as Error & { code?: string; statusCode?: number };
      err.code = 'PERMISSION_DENIED';
      err.statusCode = 403;
      throw err;
    }
  };
}
