import { ok, type Result, HukukOSError } from '@hukukos/core';
import type { Database } from '@hukukos/database';
import { searchPrecedents, getPrecedentsByIds, type PrecedentRowInternal } from '@hukukos/database';

export interface PrecedentRow {
  id: string;
  court: string;
  chamber?: string;
  decisionNumber: string;
  caseNumber?: string;
  decisionDate: Date;
  title: string;
  summary?: string;
  fullText?: string;
  canonicalUrl?: string;
  metadata: Record<string, unknown>;
}

export interface SearchPrecedentsOptions {
  query?: string;
  court?: string;
  dateFrom?: Date;
  dateTo?: Date;
  limit?: number;
}

function toRow(r: PrecedentRowInternal): PrecedentRow {
  return {
    id: r.id,
    court: r.court,
    decisionNumber: r.decisionNumber,
    caseNumber: r.caseNumber ?? undefined,
    decisionDate: r.decisionDate,
    title: r.title,
    summary: r.summary ?? undefined,
    fullText: r.fullText ?? undefined,
    canonicalUrl: r.canonicalUrl ?? undefined,
    metadata: (r.metadata ?? {}) as Record<string, unknown>,
  };
}

export class PrecedentRepository {
  constructor(private readonly db: Database) {}

  async search(opts: SearchPrecedentsOptions = {}): Promise<Result<PrecedentRow[], HukukOSError>> {
    const r = await searchPrecedents(this.db, opts);
    if (!r.ok) return ok([]);
    return ok(r.value.map(toRow));
  }

  async byIds(ids: string[]): Promise<Result<PrecedentRow[], HukukOSError>> {
    if (ids.length === 0) return ok([]);
    const r = await getPrecedentsByIds(this.db, ids);
    if (!r.ok) return ok([]);
    return ok(r.value.map(toRow));
  }
}
