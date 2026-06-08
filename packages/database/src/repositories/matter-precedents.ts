/**
 * Matter-precedent junction repository.
 *
 * Persists which precedents a lawyer has explicitly attached to a
 * matter (typically surfaced by retrieval), along with an optional
 * note. The composite primary key [matterId, precedentId] prevents
 * duplicate pins. Used to drive the matter's pinned-precedents view
 * and to feed audit/retrieval ranking signals.
 */

import { and, eq } from 'drizzle-orm';
import { ok, type Result, type HukukOSError } from '@hukukos/core';
import type { Database } from '../client';
import {
  matterPrecedents,
  type MatterPrecedent,
  type NewMatterPrecedent,
} from '../schema/matter-precedents';

export interface AttachMatterPrecedentInput {
  matterId: string;
  precedentId: string;
  addedBy: string;
  note?: string;
}

export async function attachMatterPrecedent(
  db: Database,
  input: AttachMatterPrecedentInput,
): Promise<Result<MatterPrecedent, HukukOSError>> {
  const value: NewMatterPrecedent = {
    matterId: input.matterId,
    precedentId: input.precedentId,
    addedBy: input.addedBy,
    note: input.note ?? null,
  };
  const rows = await db
    .insert(matterPrecedents)
    .values(value)
    .onConflictDoUpdate({
      target: [matterPrecedents.matterId, matterPrecedents.precedentId],
      set: { note: input.note ?? null },
    })
    .returning();
  return ok(rows[0]!);
}

export async function detachMatterPrecedent(
  db: Database,
  matterId: string,
  precedentId: string,
): Promise<Result<void, HukukOSError>> {
  await db
    .delete(matterPrecedents)
    .where(
      and(
        eq(matterPrecedents.matterId, matterId),
        eq(matterPrecedents.precedentId, precedentId),
      ),
    );
  return ok(undefined);
}

export async function listMatterPrecedents(
  db: Database,
  matterId: string,
): Promise<Result<MatterPrecedent[], HukukOSError>> {
  const rows = await db
    .select()
    .from(matterPrecedents)
    .where(eq(matterPrecedents.matterId, matterId));
  return ok(rows);
}

/**
 * Class form of the matter-precedents repository. Wraps the standalone
 * functions above so the API container can hold a single instance.
 */
export class MatterPrecedentsRepository {
  constructor(private readonly db: Database) {}
  attach = (input: AttachMatterPrecedentInput) => attachMatterPrecedent(this.db, input);
  detach = (precedentId: string, matterId: string) =>
    detachMatterPrecedent(this.db, matterId, precedentId);
  listForMatter = (matterId: string) => listMatterPrecedents(this.db, matterId);
}
