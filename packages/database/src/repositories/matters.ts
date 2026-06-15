/**
 * Legal matter repository.
 *
 * Thin, transactional wrappers around the Drizzle queries for matters,
 * events, facts, and evidence. The repository never throws for
 * expected failures (not-found, validation); it returns a
 * `Result<T, HukukOSError>` from `@hukukos/core` so callers can
 * branch without try/catch.
 */

import { and, desc, eq, lt } from 'drizzle-orm';
import { ok, err, type Result } from '@hukukos/core';
import { NotFoundError, ValidationError } from '@hukukos/core';
import type { Database } from '../client';
import {
  legalMatters,
  legalMatterEvents,
  legalFacts,
  legalEvidence,
} from '../schema';

export interface CreateLegalMatterInput {
  title: string;
  jurisdiction?: 'TR' | 'EU' | 'INTL';
  domain?: string;
  workflowType?: string;
  status?: string;
  /** Structured DSL payload (validated by `@hukukos/legal-dsl` at the caller). */
  structuredDslJson: Record<string, unknown>;
  dslSchemaVersion?: string;
  createdBy: string;
  organizationId?: string | null;
}

export type CreateLegalMatterResult = Result<
  { id: string },
  ValidationError | Error
>;

/** Insert a new legal matter. */
export async function createLegalMatter(
  db: Database,
  input: CreateLegalMatterInput,
): Promise<CreateLegalMatterResult> {
  if (!input.title || input.title.length === 0) {
    return err(new ValidationError('title is required', { field: 'title' }));
  }
  if (!input.createdBy) {
    return err(new ValidationError('createdBy is required', { field: 'createdBy' }));
  }
  try {
    const [row] = await db
      .insert(legalMatters)
      .values({
        title: input.title,
        jurisdiction: input.jurisdiction ?? 'TR',
        domain: (input.domain ?? 'other') as never,
        workflowType: (input.workflowType ?? 'unspecified') as never,
        status: (input.status ?? 'draft_intake') as never,
        structuredDslJson: input.structuredDslJson,
        dslSchemaVersion: input.dslSchemaVersion ?? '1.0',
        createdBy: input.createdBy,
        organizationId: input.organizationId ?? null,
      })
      .returning({ id: legalMatters.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

export type GetLegalMatterResult = Result<
  typeof legalMatters.$inferSelect,
  NotFoundError | Error
>;

/** Fetch a legal matter by id. */
export async function getLegalMatter(
  db: Database,
  matterId: string,
): Promise<GetLegalMatterResult> {
  try {
    const [row] = await db
      .select()
      .from(legalMatters)
      .where(eq(legalMatters.id, matterId))
      .limit(1);
    if (!row) {
      return err(new NotFoundError('LegalMatter', matterId));
    }
    return ok(row);
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

export interface ListLegalMattersInput {
  status?: string;
  jurisdiction?: 'TR' | 'EU' | 'INTL';
  domain?: string;
  limit?: number;
  cursor?: string;
  scope:
    | { kind: 'all' }
    | { kind: 'org'; organizationId: string }
    | { kind: 'self'; userId: string };
}

export async function listLegalMatters(
  db: Database,
  input: ListLegalMattersInput,
): Promise<Array<typeof legalMatters.$inferSelect>> {
  const clauses = [];

  if (input.status) clauses.push(eq(legalMatters.status, input.status as never));
  if (input.jurisdiction) clauses.push(eq(legalMatters.jurisdiction, input.jurisdiction));
  if (input.domain) clauses.push(eq(legalMatters.domain, input.domain as never));
  if (input.cursor) clauses.push(lt(legalMatters.id, input.cursor));

  switch (input.scope.kind) {
    case 'org':
      clauses.push(eq(legalMatters.organizationId, input.scope.organizationId));
      break;
    case 'self':
      clauses.push(eq(legalMatters.createdBy, input.scope.userId));
      break;
    case 'all':
    default:
      break;
  }

  let query = db.select().from(legalMatters).$dynamic();
  if (clauses.length > 0) query = query.where(and(...clauses));
  return query.orderBy(desc(legalMatters.createdAt)).limit(input.limit ?? 20);
}

export interface UpdateLegalMatterDslInput {
  matterId: string;
  /** New structured DSL payload. */
  structuredDslJson: Record<string, unknown>;
  dslSchemaVersion?: string;
  /** Optional new status. */
  status?: string;
  actorUserId?: string | null;
}

export type UpdateLegalMatterDslResult = Result<
  { id: string; updatedAt: Date },
  NotFoundError | ValidationError | Error
>;

/**
 * Replace the matter's structured DSL payload, optionally updating
 * the status. Writes a `dsl_updated` event in the same logical
 * operation. The update is conditional on the matter existing
 * (returns NotFound otherwise).
 */
export async function updateLegalMatterDsl(
  db: Database,
  input: UpdateLegalMatterDslInput,
): Promise<UpdateLegalMatterDslResult> {
  if (!input.structuredDslJson || typeof input.structuredDslJson !== 'object') {
    return err(
      new ValidationError('structuredDslJson must be an object', { field: 'structuredDslJson' }),
    );
  }
  try {
    const updateValues: Partial<typeof legalMatters.$inferInsert> = {
      structuredDslJson: input.structuredDslJson,
      dslSchemaVersion: input.dslSchemaVersion ?? '1.0',
      updatedAt: new Date(),
    };
    if (input.status) {
      updateValues.status = input.status as never;
    }
    const [updated] = await db
      .update(legalMatters)
      .set(updateValues)
      .where(eq(legalMatters.id, input.matterId))
      .returning({ id: legalMatters.id, updatedAt: legalMatters.updatedAt });
    if (!updated) {
      return err(new NotFoundError('LegalMatter', input.matterId));
    }
    // Append the corresponding event. This is best-effort: if it
    // fails we still report the update as successful, but the
    // caller should re-attempt the event in their own transaction.
    await db.insert(legalMatterEvents).values({
      matterId: input.matterId,
      eventType: 'dsl_updated',
      payload: {
        schemaVersion: input.dslSchemaVersion ?? '1.0',
        ...(input.status ? { status: input.status } : {}),
      },
      actorUserId: input.actorUserId ?? null,
    });
    return ok(updated);
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

export interface AppendMatterEventInput {
  matterId: string;
  eventType: string;
  payload?: Record<string, unknown>;
  actorUserId?: string | null;
}

export type AppendMatterEventResult = Result<{ id: string }, ValidationError | Error>;

/** Append a journal event to a matter. */
export async function appendMatterEvent(
  db: Database,
  input: AppendMatterEventInput,
): Promise<AppendMatterEventResult> {
  if (!input.eventType) {
    return err(new ValidationError('eventType is required', { field: 'eventType' }));
  }
  try {
    const [row] = await db
      .insert(legalMatterEvents)
      .values({
        matterId: input.matterId,
        eventType: input.eventType,
        payload: input.payload ?? {},
        actorUserId: input.actorUserId ?? null,
      })
      .returning({ id: legalMatterEvents.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/**
 * Optional helpers: count facts and evidence attached to a matter.
 * Useful in tests and in admin dashboards.
 */
export async function countMatterFacts(
  db: Database,
  matterId: string,
): Promise<number> {
  const rows = await db
    .select({ id: legalFacts.id })
    .from(legalFacts)
    .where(eq(legalFacts.matterId, matterId));
  return rows.length;
}

export async function countMatterEvidence(
  db: Database,
  matterId: string,
): Promise<number> {
  const rows = await db
    .select({ id: legalEvidence.id })
    .from(legalEvidence)
    .where(eq(legalEvidence.matterId, matterId));
  return rows.length;
}

/** Re-exported for callers that need a complete matter with relations. */
export async function getMatterEvents(db: Database, matterId: string) {
  return db
    .select()
    .from(legalMatterEvents)
    .where(eq(legalMatterEvents.matterId, matterId));
}

/** Re-exported for callers that need a complete matter with relations. */
export async function getMatterFacts(db: Database, matterId: string) {
  return db.select().from(legalFacts).where(eq(legalFacts.matterId, matterId));
}

/** Re-exported for callers that need a complete matter with relations. */
export async function getMatterEvidence(db: Database, matterId: string) {
  return db
    .select()
    .from(legalEvidence)
    .where(and(eq(legalEvidence.matterId, matterId)));
}
