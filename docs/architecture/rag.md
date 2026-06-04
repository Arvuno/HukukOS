# RAG Core — Architecture

**Package:** `@hukukos/rag`
**Status:** Stable (v1)
**Owners:** RAG team

## Purpose

The RAG (Retrieval-Augmented Generation) core retrieves, scores, explains, and
cites legal sources for HukukOS. It **never** generates final documents — that
is the document-generator's job. The RAG layer's output is a `RetrievalApiResult`
that downstream agents use as evidence.

## High-Level Shape

```
                  ┌──────────────────────┐
  caller ───────► │  RetrievalService    │  ← 6 public APIs
                  └──────────┬───────────┘
                             │
                             ▼
                  ┌──────────────────────┐
                  │    runPipeline       │  ← 8 stages
                  │  expand → fanout →   │
                  │  normalize → rerank →│
                  │  score → flag → cite │
                  └──────────┬───────────┘
                             │
       ┌────────────┬────────┼────────┬─────────────┐
       ▼            ▼        ▼        ▼             ▼
  ┌─────────┐ ┌─────────┐ ┌──────┐ ┌────────┐ ┌────────────┐
  │  FTS    │ │ Vector  │ │Rerank│ │Sources │ │ Precedents │
  │ adapter │ │ adapter │ │adapt.│ │  repo  │ │    repo    │
  └─────────┘ └─────────┘ └──────┘ └────────┘ └────────────┘
```

## Public APIs (6)

| API | Returns | Use case |
|-----|---------|----------|
| `searchLegislation(query, filters)` | `RetrievalApiResult` | Lawyer / agent free-text search |
| `searchPrecedents(query, filters)` | `RetrievalApiResult` | Precedent lookup |
| `retrieveForMatter(matter, options)` | `RetrievalApiResult` | Whole-matter retrieval |
| `retrieveForPetitionSection(intent, matter, filters)` | `RetrievalApiResult` | Per-section retrieval |
| `buildCitations(rows, options)` | `BuildCitationsResult` | Citation list (with rejection) |
| `explainRetrieval(run, options)` | `ExplainOutput` | Lawyer-facing explanation (TR/EN) |

## Result Object — `RetrievalResultRow`

Every row contains:

- `sourceId`, `documentId`, `chunkId` — exact location
- `title`, `canonicalUrl`, `officialIdentifier` — citation
- `court`, `chamber`, `date` — provenance
- `matchedText` — verbatim excerpt
- `relevanceScore`, `authorityScore`, `freshnessScore`, `compositeScore` — 0..1
- `reasoning` — short human-readable explanation
- `citation` — fully-formed `Citation` object
- `flags` — row-level `ConfidenceFlag[]`

Plus a run-level `ConfidenceReport`:

- `flags: ConfidenceFlag[]`
- `evidence: Record<flag, string>`
- `confidenceScore: number` (0..1)

## Scoring

Composite score is a weighted average:

```
composite = 0.50 * relevance + 0.30 * authority + 0.20 * freshness
```

| Component | Range | Formula (summary) |
|-----------|-------|-------------------|
| `relevance` | 0..1 | Per-surface (FTS/vector) max + boosts |
| `authority` | 0..1 | Source-type table + court binding + identifier bonus |
| `freshness` | 0..1 | Exponential decay, 5-year half-life |

## Confidence Flags (6)

| Flag | Row/Run | Trigger |
|------|---------|---------|
| `weak_source_support` | Run | All rows weak OR < 2 distinct sources |
| `outdated_source` | Row | `effectiveTo` in the past |
| `conflicting_source` | Run | *(reserved for future use)* |
| `missing_direct_precedent` | Run | Domain expects precedents; 0 found |
| `unofficial_source` | Row | Inactive OR no identifier/URL |
| `low_confidence` | Run | ≥ 2 upstream flags OR `confidenceScore < 0.40` |

## Pipeline Stages

1. **expand_query** — domain keywords + abbreviations + cited labels
2. **fts_search** — substring / tsvector (`PostgresFullTextSearchAdapter`)
3. **vector_search** — cosine similarity (`MockVectorSearchAdapter` / pgvector)
4. **source_adapter_search** — optional live upstream (mevzuat.gov.tr, …)
5. **normalize** — dedup by `chunkId`, merge FTS+vector surfaces
6. **rerank** — cross-encoder or LLM (`MockRerankerAdapter` for tests)
7. **score** — relevance / authority / freshness / composite
8. **flag_confidence** — row + run flag evaluation
9. **build_citations** — accept/reject with evidence
10. **finalize** — cap to `limit`, re-ordinal

## Adapters

| Concern | Production | Test |
|---------|------------|------|
| Full-text search | `PostgresFullTextSearchAdapter` | `InMemoryFullTextSearchAdapter` |
| Vector search | `PgVectorAdapter` (when pgvector enabled) | `MockVectorSearchAdapter` |
| Reranker | (Anthropic / Cohere / local) | `MockRerankerAdapter` |

## Persistence

- `legal_source_chunks.chunk_tsv` — `tsvector` GIN-indexed for FTS
- `legal_source_chunks.embedding` — JSON-encoded vector (until pgvector)
- `audit_logs.details` JSONB — stores `RetrievalRun` per retrieval call

## Audit Trail

Every API call produces a `RetrievalRun` with:

- `runId`, `kind`, `startedAt`, `finishedAt`, `durationMs`
- `query` (original + expanded), `filters`
- `steps[]` — per-stage counts and explanations
- `confidence` — flags + evidence + score
- `resultIds` — ordinals of included rows

Persisted via `recordRetrievalRun` into `audit_logs`.

## Explain Output

`explainRetrieval(run, { language: 'tr' | 'en' })` returns:

- `summary` — one-line overall status (TR/EN)
- `steps` — the audit trail
- `reasoning` — concatenated stage explanations
- `warnings` — human-readable flag messages (TR/EN)

## File Map

```
packages/rag/src/
├── index.ts                 ← re-exports the public surface
├── api/
│   ├── service.ts           ← RetrievalService (6 public APIs)
│   ├── types.ts             ← RetrievalFilters, RetrievalApiResult
│   └── __tests__/           ← the 6 listed tests
├── pipeline/
│   ├── pipeline.ts          ← runPipeline (8 stages)
│   ├── normalize.ts         ← merge FTS+vector hits
│   ├── score.ts             ← per-candidate scoring
│   ├── cite.ts              ← buildCitation / buildCitations
│   └── flags.ts             ← run-level flag evaluation
├── scoring/
│   ├── relevance.ts
│   ├── authority.ts
│   ├── freshness.ts
│   └── composite.ts
├── expansion/
│   ├── term-map.ts          ← TR legal abbreviations
│   └── expand-query.ts      ← domain keywords + abbreviations
├── audit/
│   ├── run.ts               ← RetrievalRun types
│   ├── recorder.ts          ← RunRecorder
│   ├── record.ts            ← recordRetrievalRun (DB)
│   ├── explain.tr.ts        ← Turkish flag labels
│   └── explain.en.ts        ← English flag labels
├── adapters/
│   ├── full-text/{types,in-memory,postgres,sql-client}.ts
│   ├── vector/{types,mock,postgres}.ts
│   └── reranker/{types,mock}.ts
├── repositories/
│   ├── legal-source.repository.ts
│   └── precedent.repository.ts
└── types/
    ├── result.ts            ← RetrievalResultRow
    ├── citation.ts          ← Citation
    └── flags.ts             ← ConfidenceFlag + ConfidenceReport
```

## Validation

```bash
pnpm -F @hukukos/rag typecheck
pnpm -F @hukukos/rag test
pnpm -F @hukukos/rag build
```

See `docs/runbooks/debug-retrieval.md` for failure-mode debugging.
