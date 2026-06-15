/**
 * Audit log read endpoint.
 *
 *   GET /v1/audit-logs
 *
 * Returns the most recent rows in the `audit_logs` table. Non-admins
 * can only see their own organisation's entries. The endpoint is
 * read-only; audit rows are append-only and never mutated or deleted.
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { PermissionError } from '@hukukos/core';
import type { AppContainer } from '../container.js';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import { requireDb } from '../middleware/db.js';
import { listAudit } from '@hukukos/database';

const ListAuditQuery = z.object({
  actorUserId: z.string().uuid().optional(),
  action: z.string().optional(),
  resourceKind: z.string().optional(),
  resourceId: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export async function registerAuditLogRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get(
    '/v1/audit-logs',
    { preHandler: requirePermission('admin:users') },
    async (req) => {
      const db = requireDb(c);
      const q = getValidated(req, 'query', ListAuditQuery);
      const user = req.requestContext.user!;
      // Non-admins may only read audit rows of their own organisation.
      const orgId = req.requestContext.organizationId ?? null;
      if (user.role !== 'admin' && !orgId) {
        throw new PermissionError('Only members of an organisation can read audit logs');
      }
      const items = await listAudit(db as never, {
        actorUserId: q.actorUserId,
        action: q.action,
        resourceKind: q.resourceKind,
        resourceId: q.resourceId,
        from: q.from ? new Date(q.from) : undefined,
        to: q.to ? new Date(q.to) : undefined,
        limit: q.limit,
        actorOrganizationId: user.role === 'admin' ? undefined : (orgId as string),
      });
      return { items };
    },
  );
}

export const AuditLogSchemas = { ListAuditQuery };
