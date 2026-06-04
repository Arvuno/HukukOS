# Runbook — Debug Retrieval

When a lawyer or agent reports that retrieval returned the wrong / no
results, follow this runbook. Do not skip steps.

## 0. Get the `runId`

Every retrieval call returns a `RetrievalRun` with a `runId`. Ask the
caller for it. If they don't have it, look in the `audit_logs` table:

```sql
SELECT id, action, details->'retrieval'->>'runId' AS run_id,
       details->'retrieval'->>'kind'           AS kind,
       details->'matterId'                      AS matter_id,
       occurred_at
  FROM audit_logs
 WHERE action = 'rag.retrieval.run'
   AND occurred_at > now() - interval '1 day'
 ORDER BY occurred_at DESC
 LIMIT 50;
```

## 1. Inspect the run summary

Look at `details->'retrieval'->'confidence'`:

- **`flags`**: which flags fired?
- **`confidenceScore`**: is it below 0.4? (auto-likely-`low_confidence`)
- **`evidence`**: why each flag fired

If `weak_source_support` is present with "1 hit, 1 source" → the FTS
adapter found exactly one chunk, and the vector adapter found nothing.
This is the most common failure mode in development.

## 2. Inspect the steps

`details->'retrieval'->'steps'` is a JSON array of:

```json
{ "stage": "fts_search", "counts": { "in": 1, "out": 0, "dropped": 0 }, ... }
```

| Stage | 0 hits | High count dropped | Slow |
|-------|--------|--------------------|------|
| `expand_query` | n/a | n/a | n/a |
| `fts_search` | See §3 | n/a | n/a |
| `vector_search` | See §4 | n/a | pgvector not enabled yet |
| `source_adapter_search` | Live upstream down | n/a | Slow network |
| `normalize` | n/a | All hits have same `chunkId` | n/a |
| `rerank` | Mock returns input | n/a | Slow LLM call |
| `score_*` | n/a | n/a | n/a |
| `flag_confidence` | n/a | n/a | n/a |
| `build_citations` | All rows rejected | n/a | n/a |
| `finalize` | n/a | `limit` too small | n/a |

## 3. FTS returns 0 hits

```sql
-- Is the chunk there at all?
SELECT chunk_id, length(chunk_text)
  FROM legal_source_chunks
 WHERE chunk_text ILIKE '%<keyword>%'
 LIMIT 10;

-- Is the tsvector column populated?
SELECT chunk_id, chunk_tsv IS NULL AS tsv_null
  FROM legal_source_chunks
 LIMIT 5;
```

If `chunk_tsv` is `NULL`, the migration
`migrations/2026_06_04_add_chunk_tsv.sql` has not been run:

```bash
psql "$DATABASE_URL" \
  -f packages/database/migrations/2026_06_04_add_chunk_tsv.sql
```

If the chunk does not exist, the document has not been ingested. Check
the document-ingestion job logs.

## 4. Vector returns 0 hits

`pgvector` is not yet enabled in the database. Until it is, the
`PgVectorAdapter` skeleton returns `[]`. Use the FTS adapter as the
sole retrieval surface in development.

To check whether pgvector is enabled:

```sql
SELECT * FROM pg_extension WHERE extname = 'vector';
```

If absent, pgvector must be provisioned in the DB image.

## 5. Low confidence

`low_confidence` triggers when ≥ 2 flags fire OR `confidenceScore < 0.40`.

| Pair of flags | Likely cause |
|---------------|--------------|
| `weak_source_support` + `missing_direct_precedent` | Domain expects precedents (e.g. `family_law`) but the precedent table is empty. Ingest precedents. |
| `weak_source_support` + `outdated_source` | All matches are repealed statutes. Update the corpus. |
| `weak_source_support` + `unofficial_source` | The only matching source is unofficial. Cite cautiously. |

## 6. Citation rejected

`buildCitations` rejects a row when:

- `flags` includes `unofficial_source` AND `includeUnofficial` is false
- `compositeScore < minCompositeScore` (default 0.30)
- `matchedText` is empty or < 8 characters
- row kind is `explanation` (internal rows)

Inspect `r.rejected[*].reason`. The most common is
`compositeScore X < 0.30` — meaning the row was retrieved but not
relevant enough to cite.

## 7. Expansion didn't add expected terms

`run.query.expanded` should include the original + abbreviation
expansions + domain keywords + cited labels. If it does not:

- `term-map.ts` — abbreviation not in the table → add it
- `expand-query.ts` — domain not in `TR_DOMAIN_KEYWORDS` → add it to
  `legal-dsl/src/domains.ts`

## 8. Recap

| Symptom | First check |
|---------|-------------|
| Empty rows | `fts_search` count in steps |
| Wrong rows | `relevanceScore` and `compositeScore` |
| Citations rejected | `r.rejected[*].reason` |
| Low overall confidence | `confidence.flags` + `evidence` |
| Slow retrieval | `durationMs` per step |
| Expansion missing | `query.expanded` length |

## 9. Escalation

If the run is correct but the lawyer disagrees with the answer, the
issue is upstream of retrieval (matter classification, prompt, etc.).
Route to the agent-engine team.
