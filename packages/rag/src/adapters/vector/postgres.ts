/**
 * PgVectorAdapter — skeleton for pgvector-backed vector search.
 *
 * pgvector is not yet enabled in the database; this adapter is a
 * compile-clean placeholder. When pgvector is provisioned, the
 * implementation will switch to:
 *
 *   SELECT chunk_id, document_id, source_id, chunk_text, ...
 *     FROM legal_source_chunks
 *    WHERE embedding <=> $1::vector
 *    ORDER BY embedding <=> $1::vector ASC
 *    LIMIT $2
 */
import { ok, type Result, SourceUnavailableError } from '@hukukos/core';
import type { VectorSearchAdapter, VectorSearchHit, VectorSearchQuery } from './types.js';
import type { SqlClient } from '../full-text/sql-client.js';

export interface PgVectorAdapterDeps {
  sql: SqlClient;
  dimensions: number;
}

export class PgVectorAdapter implements VectorSearchAdapter {
  readonly id = 'pgvector';
  readonly dimensions: number;
  constructor(private readonly deps: PgVectorAdapterDeps) {
    this.dimensions = deps.dimensions;
  }

  async search(q: VectorSearchQuery): Promise<Result<VectorSearchHit[], SourceUnavailableError>> {
    // pgvector is not enabled yet — return empty result.
    void q; void this.deps;
    return ok([]);
  }
}
