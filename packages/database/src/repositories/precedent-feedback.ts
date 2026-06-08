/**
 * Precedent feedback repository.
 *
 * Lawyer feedback on precedents surfaced for a matter. One row per
 * (matter, precedent, user) recording whether the user found the
 * precedent useful and an optional free-text note. Used to tune
 * retrieval ranking and to surface disagreements between lawyers
 * working the same matter. The unique index enforces
 * upsert-by-user semantics.
 */

import { eq } from 'drizzle-orm';
import { ok, type Result, type HukukOSError } from '@hukukos/core';
import type { Database } from '../client';
import {
  precedentFeedback,
  type PrecedentFeedback,
  type NewPrecedentFeedback,
} from '../schema/precedent-feedback';

export interface UpsertPrecedentFeedbackInput {
  matterId: string;
  precedentId: string;
  userId: string;
  useful: boolean;
  note?: string;
}

export async function upsertPrecedentFeedback(
  db: Database,
  input: UpsertPrecedentFeedbackInput,
): Promise<Result<PrecedentFeedback, HukukOSError>> {
  const value: NewPrecedentFeedback = {
    matterId: input.matterId,
    precedentId: input.precedentId,
    userId: input.userId,
    useful: input.useful,
    note: input.note ?? null,
  };
  const rows = await db
    .insert(precedentFeedback)
    .values(value)
    .onConflictDoUpdate({
      target: [
        precedentFeedback.matterId,
        precedentFeedback.precedentId,
        precedentFeedback.userId,
      ],
      set: { useful: input.useful, note: input.note ?? null },
    })
    .returning();
  return ok(rows[0]!);
}

export async function listPrecedentFeedbackForMatter(
  db: Database,
  matterId: string,
): Promise<Result<PrecedentFeedback[], HukukOSError>> {
  const rows = await db
    .select()
    .from(precedentFeedback)
    .where(eq(precedentFeedback.matterId, matterId));
  return ok(rows);
}

export async function listPrecedentFeedbackForUser(
  db: Database,
  userId: string,
): Promise<Result<PrecedentFeedback[], HukukOSError>> {
  const rows = await db
    .select()
    .from(precedentFeedback)
    .where(eq(precedentFeedback.userId, userId));
  return ok(rows);
}

/**
 * Class form of the precedent-feedback repository. The class is a thin
 * wrapper over the standalone functions above; it exists so the API
 * container can hold a single instance with bound methods.
 */
export class PrecedentFeedbackRepository {
  constructor(private readonly db: Database) {}
  upsert = (input: UpsertPrecedentFeedbackInput) => upsertPrecedentFeedback(this.db, input);
  listForMatter = (matterId: string) => listPrecedentFeedbackForMatter(this.db, matterId);
  listForUser = (userId: string) => listPrecedentFeedbackForUser(this.db, userId);
}
