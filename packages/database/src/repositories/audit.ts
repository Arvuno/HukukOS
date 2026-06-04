/**
 * Audit log repository.
 *
 * Append-only. There is no `updateAuditLog` or `deleteAuditLog` —
 * by design. Every user-visible mutation is expected to call
 * `recordAudit` in the same logical operation.
 */

import { and, eq, desc, gte, lte, type SQL } from 'drizzle-orm';
import { ok, err, type Result } from '@hukukos/core';
import { ValidationError } from '@hukukos/core';
import type { Database } from '../client';
import { auditLogs } from '../schema';

export interface RecordAuditInput {
  actorUserId?: string | null;
  actorOrganizationId?: string | null;
  action: string;
  resourceKind?: string | null;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export type RecordAuditResult = Result<{ id: string }, ValidationError | Error>;

/** Append a row to the audit log. */
export async function recordAudit(
  db: Database,
  input: RecordAuditInput,
): Promise<RecordAuditResult> {
  if (!input.action) {
    return err(new ValidationError('action is required', { field: 'action' }));
  }
  try {
    const [row] = await db
      .insert(auditLogs)
      .values({
        actorUserId: input.actorUserId ?? null,
        actorOrganizationId: input.actorOrganizationId ?? null,
        action: input.action,
        resourceKind: input.resourceKind ?? null,
        resourceId: input.resourceId ?? null,
        details: input.details ?? {},
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        requestId: input.requestId ?? null,
      })
      .returning({ id: auditLogs.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

export interface ListAuditOptions {
  actorUserId?: string;
  actorOrganizationId?: string;
  action?: string;
  resourceKind?: string;
  resourceId?: string;
  from?: Date;
  to?: Date;
  limit?: number;
}

/** Query the audit log. */
export async function listAudit(db: Database, options: ListAuditOptions = {}) {
  const clauses: SQL[] = [];
  if (options.actorUserId) clauses.push(eq(auditLogs.actorUserId, options.actorUserId));
  if (options.actorOrganizationId)
    clauses.push(eq(auditLogs.actorOrganizationId, options.actorOrganizationId));
  if (options.action) clauses.push(eq(auditLogs.action, options.action));
  if (options.resourceKind) clauses.push(eq(auditLogs.resourceKind, options.resourceKind));
  if (options.resourceId) clauses.push(eq(auditLogs.resourceId, options.resourceId));
  if (options.from) clauses.push(gte(auditLogs.occurredAt, options.from));
  if (options.to) clauses.push(lte(auditLogs.occurredAt, options.to));
  const q = db.select().from(auditLogs);
  const filtered = clauses.length > 0 ? q.where(and(...clauses)) : q;
  return filtered.orderBy(desc(auditLogs.occurredAt)).limit(options.limit ?? 100);
}
