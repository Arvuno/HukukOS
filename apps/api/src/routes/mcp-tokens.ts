/**
 * MCP token management.
 *
 *   POST   /v1/mcp/tokens   — mint a new long-lived MCP bearer token
 *   GET    /v1/mcp/tokens   — list the caller's tokens
 *   DELETE /v1/mcp/tokens/:id — revoke a token
 *
 * The actual token is shown ONLY in the create response; subsequent
 * reads return a fingerprint prefix. Revoked tokens are stamped with
 * `revokedAt`; the verifier (worker / mcp-server) refuses them.
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { randomBytes, createHash } from 'node:crypto';
import { eq, and, desc, isNull } from 'drizzle-orm';
import { NotFoundError, PermissionError } from '@hukukos/core';
import type { AppContainer } from '../container.js';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import { requireDb } from '../middleware/db.js';
import { schema } from '@hukukos/database';

const CreateTokenBody = z.object({
  label: z.string().min(1).max(200),
  /** TTL in days (1..365). Defaults to 90. */
  ttlDays: z.coerce.number().int().min(1).max(365).default(90),
  /** Tools the token is allowed to invoke. Empty = read-only. */
  allowedTools: z.array(z.string().min(1).max(64)).default([]),
});

const IdParams = z.object({ id: z.string().uuid() });

const TOKEN_PREFIX = 'hkmcp_';
function mintToken(): { raw: string; hash: string; prefix: string } {
  const body = randomBytes(32).toString('base64url');
  const raw = `${TOKEN_PREFIX}${body}`;
  return {
    raw,
    hash: createHash('sha256').update(raw).digest('hex'),
    prefix: raw.slice(0, 12),
  };
}

type TokenRow = {
  id: string;
  userId: string;
  label: string | null;
  tokenHash: string;
  prefix: string | null;
  allowedTools: string[];
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  lastUsedAt: Date | null;
};

function publicShape(row: TokenRow) {
  return {
    id: row.id,
    label: row.label,
    prefix: row.prefix,
    allowedTools: row.allowedTools,
    expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
    revokedAt: row.revokedAt ? new Date(row.revokedAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
    lastUsedAt: row.lastUsedAt ? new Date(row.lastUsedAt).toISOString() : null,
  };
}

export async function registerMcpTokenRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  // POST /v1/mcp/tokens
  app.post(
    '/v1/mcp/tokens',
    {
      preHandler: requirePermission('cases:write'),
      config: {
        audit: {
          action: 'mcp.token.create',
          resourceKind: 'mcp_token',
          resourceId: (_req, payload) => {
            if (typeof payload === 'object' && payload && 'id' in payload) {
              const v = (payload as { id?: unknown }).id;
              return typeof v === 'string' ? v : null;
            }
            return null;
          },
        },
      },
    },
    async (req, reply) => {
      const db = requireDb(c);
      const body = getValidated(req, 'body', CreateTokenBody);
      const user = req.requestContext.user!;
      const token = mintToken();
      const expiresAt = new Date(Date.now() + body.ttlDays * 86_400_000);
      const [row] = await db
        .insert(schema.mcpTokens)
        .values({
          userId: user.id,
          tokenHash: token.hash,
          label: body.label,
          allowedTools: body.allowedTools,
          expiresAt,
        })
        .returning();
      if (!row) throw new Error('mcp token insert returned no row');
      return reply.code(201).send({
        ...publicShape(row as TokenRow),
        token: token.raw,
        warning: 'Store the token securely. It will not be shown again.',
      });
    },
  );

  // GET /v1/mcp/tokens
  app.get(
    '/v1/mcp/tokens',
    { preHandler: requirePermission('cases:read') },
    async (req) => {
      const db = requireDb(c);
      const user = req.requestContext.user!;
      const rows = (await db
        .select()
        .from(schema.mcpTokens)
        .where(and(eq(schema.mcpTokens.userId, user.id), isNull(schema.mcpTokens.revokedAt)))
        .orderBy(desc(schema.mcpTokens.createdAt))) as TokenRow[];
      return { items: rows.map(publicShape) };
    },
  );

  // DELETE /v1/mcp/tokens/:id
  app.delete<{ Params: { id: string } }>(
    '/v1/mcp/tokens/:id',
    {
      preHandler: requirePermission('cases:write'),
      config: {
        audit: {
          action: 'mcp.token.revoke',
          resourceKind: 'mcp_token',
          resourceId: (req) => (req.params as { id?: string }).id ?? null,
        },
      },
    },
    async (req) => {
      const db = requireDb(c);
      const { id } = getValidated(req, 'params', IdParams);
      const user = req.requestContext.user!;
      const [row] = (await db
        .select()
        .from(schema.mcpTokens)
        .where(eq(schema.mcpTokens.id, id))
        .limit(1)) as TokenRow[];
      if (!row) throw new NotFoundError('McpToken', id);
      if (row.userId !== user.id && user.role !== 'admin') {
        throw new PermissionError('You can only revoke your own tokens');
      }
      const [updated] = (await db
        .update(schema.mcpTokens)
        .set({ revokedAt: new Date() })
        .where(eq(schema.mcpTokens.id, id))
        .returning()) as TokenRow[];
      if (!updated) throw new Error('mcp token revoke returned no row');
      return { id, status: 'revoked' as const, revokedAt: new Date(updated.revokedAt!).toISOString() };
    },
  );
}

export const McpTokenSchemas = { CreateTokenBody, IdParams };
