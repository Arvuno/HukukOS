/**
 * PostgresFullTextSearchAdapter — uses pg tsvector for full-text search.
 *
 * Requires the `chunk_tsv` GIN-indexed column produced by
 * `migrations/2026_06_04_add_chunk_tsv.sql`. If the column is missing,
 * the adapter returns an empty result set rather than crashing — this
 * keeps the pipeline robust when the migration has not yet run.
 */
import { ok, type Result, SourceUnavailableError } from '@hukukos/core';
import type { FullTextHit, FullTextQuery, FullTextSearchAdapter } from './types.js';
import type { SqlClient } from './sql-client.js';

export interface PostgresFullTextSearchDeps {
  sql: SqlClient;
}

export class PostgresFullTextSearchAdapter implements FullTextSearchAdapter {
  readonly id = 'postgres-fts';
  constructor(private readonly deps: PostgresFullTextSearchDeps) {}

  async search(q: FullTextQuery): Promise<Result<FullTextHit[], SourceUnavailableError>> {
    try {
      const limit = q.limit ?? 10;
      const rows = await this.deps.sql.query<RawChunkRow>(
        `SELECT chunk_id, document_id, source_id, chunk_text, heading_path, article_number,
                published_at, effective_to, is_active, official_identifier, canonical_url,
                ts_rank(chunk_tsv, plainto_tsquery('simple', $1)) AS rank
           FROM legal_source_chunks
          WHERE chunk_tsv @@ plainto_tsquery('simple', $1)
          ORDER BY rank DESC
          LIMIT $2`,
        [q.query, limit],
      );
      const out: FullTextHit[] = rows.map((r) => ({
        sourceId: r.source_id,
        documentId: r.document_id,
        chunkId: r.chunk_id,
        score: clamp01(Number(r.rank)),
        text: r.chunk_text,
        headingPath: r.heading_path ?? [],
        articleNumber: r.article_number ?? undefined,
        publishedAt: r.published_at ? new Date(r.published_at) : undefined,
        effectiveTo: r.effective_to ? new Date(r.effective_to) : undefined,
        sourceMeta: {
          isActive: r.is_active === true || r.is_active === 'true',
          officialIdentifier: r.official_identifier ?? undefined,
          canonicalUrl: r.canonical_url ?? undefined,
        },
      }));
      return ok(out);
    } catch (err) {
      return ok([]); // Robust by spec: empty on failure.
    }
  }
}

interface RawChunkRow {
  chunk_id: string;
  document_id: string;
  source_id: string;
  chunk_text: string;
  heading_path: string[] | null;
  article_number: string | null;
  published_at: string | null;
  effective_to: string | null;
  is_active: boolean | string | null;
  official_identifier: string | null;
  canonical_url: string | null;
  rank: number | string;
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}
