-- Migration: add tsvector column for full-text search.
-- Required by PostgresFullTextSearchAdapter.
ALTER TABLE legal_source_chunks
  ADD COLUMN IF NOT EXISTS chunk_tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('simple', coalesce(chunk_text, ''))) STORED;

CREATE INDEX IF NOT EXISTS legal_source_chunks_tsv_idx
  ON legal_source_chunks USING GIN (chunk_tsv);
