# RAG Core — Design Spec

**Date:** 2026-06-03
**Status:** Brainstorming → user review
**Author:** Claude (brainstorming + writing-plans flow)

---

## 0. Goal

Build a source-grounded retrieval layer for HukukOS at `packages/rag`. The RAG
core **never generates final artefacts**. It only:

- retrieves (full-text, vector, live source adapter, precedent repository),
- scores (relevance, authority, freshness),
- explains (reasoning, audit trail, confidence flags),
- cites (renders `Citation` objects ready to bind into a document).

The retrieval APIs are public, the new code is additive alongside the
existing `HybridRetriever`, and every result row is linked to a real,
verbatim source.

## 1. Decisions (from brainstorming)

| Question | Decision |
|---|---|
| Relation to existing `HybridRetriever` | **Coexist (additive).** New APIs live next to it; nothing in `agent-engine` or `apps/*` changes. |
| Postgres FTS | **tsvector + GIN** with a generated column. Migration is additive. |
| Query expansion | **Domain keywords + hand-curated term map + cited sources.** No LLM, no network. |
| Pipeline shape | **One shared `RetrievalPipeline`** consumed by all 6 public APIs (Approach A). |
| Language for `explainRetrieval` warnings | **Turkish (default)**, with English templates in parallel. |

## 2. Architecture & layering

```
packages/rag/src/
├── api/                          public retrieval APIs (the 6 methods)
│   ├── service.ts                RetrievalService
│   └── types.ts                  RetrievalFilters, RetrievalApiResult, …
├── pipeline/                     shared RetrievalPipeline
│   ├── pipeline.ts               orchestrates expand→fanout→normalize→rerank→score→flag→cite→audit
│   ├── expansion.ts              expandQuery(matter, { query })
│   ├── normalize.ts              adapter hits → RetrievalCandidateRow
│   ├── rerank.ts                 RerankStage
│   ├── score.ts                  composite score + config
│   ├── flags.ts                  ConfidenceFlag evaluation
│   └── cite.ts                   CitationBuilder
├── audit/
│   ├── run.ts                    RetrievalRun, RetrievalRunStep, RunRecorder
│   ├── confidence.ts             ConfidenceReport
│   ├── explain.tr.ts             Turkish warning templates
│   └── explain.en.ts             English warning templates
├── scoring/                      pure scoring functions
│   ├── relevance.ts
│   ├── authority.ts
│   ├── freshness.ts
│   └── composite.ts
├── repositories/
│   ├── legal-source.repository.ts
│   └── precedent.repository.ts
├── adapters/
│   ├── full-text/
│   │   ├── types.ts              FullTextSearchAdapter, FullTextHit, FullTextQuery
│   │   ├── in-memory.ts          InMemoryFullTextSearchAdapter
│   │   └── postgres.ts           PostgresFullTextSearchAdapter (tsvector + GIN)
│   ├── vector/
│   │   ├── types.ts              VectorSearchAdapter
│   │   ├── mock.ts               MockVectorSearchAdapter
│   │   └── pgvector.ts           PgVectorAdapter (skeleton, embedding stored as text today)
│   └── reranker/
│       ├── types.ts              RerankerAdapter
│       └── mock.ts               MockRerankerAdapter
├── expansion/
│   └── term-map.ts               hand-curated KVKK / IYS / … term map
├── types/
│   ├── result.ts                 RetrievalResultRow
│   ├── flags.ts                  CONFIDENCE_FLAGS, ConfidenceFlag, ConfidenceReport
│   └── citation.ts               rich Citation
├── retrieval-candidate.ts        RetrievalCandidateRow (pipeline-internal currency)
├── retriever.ts                  (unchanged) HybridRetriever
├── embedding.ts                  (unchanged)
├── vector-store.ts               (unchanged)
└── index.ts                      re-exports both old and new surfaces
```

**Key boundaries**

- `RetrievalService` is the only public entry point for the 6 new APIs.
- Adapters are injected through a single `RetrievalDeps` aggregate.
- Pipeline stages are pure functions of their inputs + `Clock`; the only
  side-effect is the `RunRecorder`.
- `LegalSourceRepository` and `PrecedentRepository` wrap the Drizzle queries
  in `packages/database/src/repositories/sources.ts` and convert to DTOs.

## 3. Data model

### 3.1 `RetrievalResultRow` (the canonical result object)

```ts
import type { Citation } from './citation.js';
import type { ConfidenceFlag } from './flags.js';
import type { LegalDomain } from '@hukukos/legal-dsl';

export type RetrievalHitKind = 'legislation' | 'precedent' | 'explanation';
export type RetrievalSurface = 'fts' | 'vector' | 'source-adapter' | 'reranked' | 'expanded';

export interface RetrievalResultRow {
  /** Stable ordinal within a run: 0, 1, 2 … so citations like [3] are stable. */
  ordinal: number;
  kind: RetrievalHitKind;

  // Identifiers
  sourceId: string;            // catalog id, e.g. 'tr-mevzuat-tuketici-kanunu'
  documentId?: string;         // legal_source_documents.id (UUID)
  chunkId?: string;            // legal_source_chunks.id (UUID)
  precedentId?: string;        // legal_precedents.id (UUID)

  // Display
  title: string;
  canonicalUrl?: string;
  officialIdentifier?: string;
  court?: string;              // precedents only
  chamber?: string;            // precedents only
  date?: string;               // ISO 8601

  // Retrieval surface
  matchedText: string;
  headingPath: string[];
  surface: RetrievalSurface[];

  // Scores
  relevanceScore: number;      // 0..1
  authorityScore: number;       // 0..1
  freshnessScore: number;      // 0..1
  compositeScore: number;      // 0..1

  // Reasoning
  reasoning: string;
  flags: ConfidenceFlag[];

  // Citation (null only for 'explanation' rows)
  citation: Citation | null;
}
```

### 3.2 `Citation` (rich; supersedes the legacy interface in `legal-dsl`)

```ts
export interface Citation {
  id: string;
  sourceId: string;
  documentId?: string;
  chunkId?: string;
  precedentId?: string;

  label: string;               // e.g. "TBK m. 11"
  quote: string;               // verbatim; never paraphrased

  canonicalUrl?: string;
  officialIdentifier?: string;
  court?: string;
  chamber?: string;
  date?: string;               // ISO 8601

  authorityScore: number;      // carry-through
  freshnessScore: number;      // carry-through
  fullReference: string;       // rendered: "TBMM · Kanun No. 6098 · m. 11 · RG 04.02.2011"
}
```

**Back-compat note.** `packages/legal-dsl/src/citation.ts` keeps its existing
`interface Citation` for callers that already import it. The new rich
`Citation` is exported from `@hukukos/rag` only. When the document-generator
binds a `Citation` into a `LegalSourceReference`, it copies
`Citation.quote` into `LegalSourceReference.passageQuote` **verbatim**.

### 3.3 `ConfidenceFlag` and `ConfidenceReport`

```ts
export const CONFIDENCE_FLAGS = [
  'weak_source_support',
  'outdated_source',
  'conflicting_source',
  'missing_direct_precedent',
  'unofficial_source',
  'low_confidence',
] as const;
export type ConfidenceFlag = (typeof CONFIDENCE_FLAGS)[number];

export interface ConfidenceReport {
  flags: ConfidenceFlag[];
  evidence: Partial<Record<ConfidenceFlag, string>>;
  confidenceScore: number;     // 0..1
}
```

### 3.4 `RetrievalCandidateRow` (pipeline-internal currency)

```ts
export interface RetrievalCandidateRow {
  sourceId: string;
  documentId?: string;
  chunkId?: string;
  precedentId?: string;
  kind: 'legislation' | 'precedent';
  title: string;
  text: string;
  headingPath: string[];
  articleNumber?: string;
  court?: string;
  chamber?: string;
  publishedAt?: Date;
  effectiveTo?: Date | null;
  sourceMeta: {
    isActive: boolean;
    authority?: string;
    canonicalUrl?: string;
    officialIdentifier?: string;
    sourceType: string;
  };
  /** Per-surface score; multiple entries when several adapters produced the same candidate. */
  perSurfaceScore: Partial<Record<RetrievalSurface, number>>;
  surface: RetrievalSurface[];
  /** Re-ranker candidate score (if reranker ran). */
  rerankerScore?: number;
}
```

## 4. Adapters

### 4.1 `FullTextSearchAdapter`

```ts
export interface FullTextHit {
  sourceId: string;
  documentId: string;
  chunkId: string;
  score: number;
  text: string;
  headingPath: string[];
  articleNumber?: string;
  publishedAt?: Date;
  effectiveTo?: Date | null;
  sourceMeta: { isActive: boolean; authority?: string; canonicalUrl?: string; officialIdentifier?: string };
}
export interface FullTextQuery {
  query: string;
  limit?: number;
  sourceIds?: string[];
  documentKind?: 'statute' | 'regulation' | 'decision' | 'guidance' | 'any';
  publishedAfter?: string;
}
export interface FullTextSearchAdapter {
  readonly id: string;
  search(q: FullTextQuery): Promise<Result<FullTextHit[], SourceUnavailableError>>;
}
```

**Implementations**

- `InMemoryFullTextSearchAdapter` — in-memory index; `seed(hits)` helper for tests.
- `PostgresFullTextSearchAdapter` — uses the new `chunk_tsv tsvector` column with
  GIN index; `websearch_to_tsquery('simple', $1)` + `ts_rank_cd`.

### 4.2 `VectorSearchAdapter` (separate from the existing `VectorStore`)

```ts
export interface VectorSearchHit {
  sourceId: string;
  documentId: string;
  chunkId: string;
  score: number;            // cosine
  text: string;
  headingPath: string[];
  articleNumber?: string;
  publishedAt?: Date;
  effectiveTo?: Date | null;
  sourceMeta: { isActive: boolean; authority?: string; canonicalUrl?: string; officialIdentifier?: string };
}
export interface VectorSearchQuery {
  vector: number[];
  limit?: number;
  minScore?: number;
  sourceIds?: string[];
  documentKind?: 'statute' | 'regulation' | 'decision' | 'guidance' | 'any';
}
export interface VectorSearchAdapter {
  readonly id: string;
  readonly dimensions: number;
  search(q: VectorSearchQuery): Promise<Result<VectorSearchHit[], SourceUnavailableError>>;
}
```

**Implementations**

- `MockVectorSearchAdapter` — cosine over an in-memory `Map<chunkId, { vector, hit }>`;
  honours `sourceIds` and `documentKind` filters.
- `PgVectorAdapter` (skeleton) — constructor `(db, opts)`; SQL body stubbed with
  a `// requires pgvector; current schema has embedding::text` comment. Tests
  assert only the adapter shape.

### 4.3 `RerankerAdapter`

```ts
export interface RerankInput { query: string; candidates: RetrievalCandidateRow[]; }
export interface RerankOutput { reranked: RetrievalCandidateRow[]; confidence: number; }
export interface RerankerAdapter {
  readonly id: string;
  rerank(input: RerankInput): Promise<Result<RerankOutput, SourceUnavailableError>>;
}
```

**Implementations**

- `MockRerankerAdapter` — identity: `reranked = input.candidates`, `confidence = 0.5`.

### 4.4 `LegalSourceRepository`

```ts
export interface LegalSourceRow { /* matches legal_sources table */ }
export interface LegalSourceDocumentRow { /* matches legal_source_documents */ }
export interface LegalSourceChunkRow { id: string; documentId: string; chunkIndex: number; chunkText: string; headingPath: string[]; articleNumber?: string; metadata: Record<string, unknown>; }

export interface LegalSourceRepository {
  listSources(opts?: { sourceType?: string; isActive?: boolean }): Promise<Result<LegalSourceRow[], HukukOSError>>;
  listDocuments(sourceId: string, opts?: { limit?: number }): Promise<Result<LegalSourceDocumentRow[], HukukOSError>>;
  getDocument(id: string): Promise<Result<LegalSourceDocumentRow, HukukOSError>>;
  listChunks(documentId: string, opts?: { limit?: number; fromIndex?: number }): Promise<Result<LegalSourceChunkRow[], HukukOSError>>;
}
```

**Implementation** — wraps the existing
`listLegalSources / listSourceDocuments / getLegalSource / listSourceChunks` in
`packages/database/src/repositories/sources.ts`; converts Drizzle rows to DTOs.

### 4.5 `PrecedentRepository`

```ts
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
export interface PrecedentRepository {
  byId(id: string): Promise<Result<PrecedentRow, HukukOSError>>;
  byIds(ids: string[]): Promise<Result<PrecedentRow[], HukukOSError>>;
  search(opts: { query?: string; court?: string; chamber?: string; dateFrom?: Date; dateTo?: Date; limit?: number }): Promise<Result<PrecedentRow[], HukukOSError>>;
}
```

**Implementation** — adds two read functions (`search`, `byIds`) to the
existing `packages/database/src/repositories/sources.ts`. No schema change.

### 4.6 Wiring

```ts
export interface RetrievalDeps {
  fts: FullTextSearchAdapter;
  vector: VectorSearchAdapter;
  reranker: RerankerAdapter;
  sources: LegalSourceRepository;
  precedents: PrecedentRepository;
  legalSourceRegistry: LegalSourceRegistry;
  embedding: EmbeddingProvider;
  clock: Clock;
  logger: Logger;
  config: RetrievalConfig;
}
```

## 5. Scoring & confidence

### 5.1 `relevanceScore`

```
base       = max over surfaces of the per-surface score
boost      = +0.05 if 2+ distinct surfaces surfaced the row
            +0.03 if any of the matter's legalSources or precedents is this row
            -0.10 if reranker rejected (confidence < 0.3)
relevance  = clamp(base * (1 + boost), 0, 1)
```

### 5.2 `authorityScore` (default table)

| Signal | Score |
|---|---|
| `sourceType === 'kanun'` | 1.00 |
| `sourceType === 'kanun_hukmunde_kararname'` | 0.95 |
| `sourceType === 'yonetmelik'` | 0.90 |
| `sourceType === 'teblig'` | 0.80 |
| `sourceType === 'court_decision'` and `court ∈ {yargitay, danistay, aym}` | 0.85 binding / 0.70 persuasive |
| `sourceType === 'court_decision'` other | 0.55 |
| `sourceType === 'guideline'` | 0.65 |
| `sourceType === 'unofficial'` or unknown | 0.30 |
| `isActive === false` | forced 0.10 |
| no `officialIdentifier` AND no `canonicalUrl` | capped 0.40 |
| `authority` matches a known authority | +0.05 |

`authority = clamp(sum, 0, 1)`.

### 5.3 `freshnessScore`

```
age        = max(0, now - max(publishedAt, effectiveFrom))
halfLife   = 5 years
freshness  = exp(-ln(2) * age / halfLife)
```

- if `effectiveTo < now` → `freshness = min(freshness, 0.20)` and flag `outdated_source`.
- if `effectiveTo` within 6 months → `freshness = min(freshness, 0.50)`.

### 5.4 `compositeScore`

```
composite = 0.50 * relevance + 0.30 * authority + 0.20 * freshness
```

Weights live in `RetrievalConfig.compositeWeights`; validated (sum to 1) at boot.

### 5.5 Confidence flags

| Flag | Scope | Fires when |
|---|---|---|
| `weak_source_support` | run | `relevanceScore < 0.40` for every hit, or fewer than 2 distinct sources produced hits. |
| `outdated_source` | row | `effectiveTo < now` OR (`publishedAt < now - 10y` for `volatile` domains: consumer, KVKK, IYS). |
| `conflicting_source` | run | 2+ hits of equal rank disagree on a fact pattern (heuristic marker list, v1). |
| `missing_direct_precedent` | run | matter's `primaryDomain ∈ {family_law, labor_law, commercial, consumer_law}` AND no precedent hit. |
| `unofficial_source` | row | `isActive === false` OR (no `officialIdentifier` AND no `canonicalUrl` AND `sourceType !== 'court_decision'`). |
| `low_confidence` | run | 2+ of the above, OR `confidenceScore < 0.40`. |

`confidenceScore = 1 - min(1, sum_of_flag_weights)` with weights
`{ weak: 0.30, outdated: 0.15, conflicting: 0.35, missing_precedent: 0.20, unofficial: 0.20 }`.

## 6. Retrieval APIs (the 6 public methods)

All return `RetrievalApiResult` with `{ run, rows, confidence }`.

```ts
export interface RetrievalFilters {
  sourceIds?: string[];
  documentKind?: 'statute' | 'regulation' | 'decision' | 'guidance' | 'any';
  court?: string;
  chamber?: string;
  dateFrom?: string;
  dateTo?: string;
  domain?: LegalDomain;
  limit?: number;                       // default 10
  includeLiveSourceAdapter?: boolean;
  weights?: CompositeWeights;
}

export interface RetrievalApiResult {
  run: RetrievalRun;
  rows: RetrievalResultRow[];
  confidence: ConfidenceReport;
}
```

- **`searchLegislation(query, filters?)`** — expand (matter-less) → FTS + Vector + (optional) live source adapter → drop non-legislation.
- **`searchPrecedents(query, filters?)`** — FTS + Vector + `PrecedentRepository.search()`.
- **`retrieveForMatter(matter, options?)`** — query from `intake.summary + claims[] + legalSources[].label + precedents[].label`; matter-aware expansion; FTS + Vector + live adapter + precedent search.
- **`retrieveForPetitionSection(sectionIntent: string, matter, filters?)`** — same as `retrieveForMatter` with section-aware query bias. `sectionIntent` is plain `string` (either a `PetitionSectionType` value or a free-text intent).
- **`buildCitations(rows)`** — pure, sync. Returns `{ citations, rejected }`; rejects rows with `unofficial_source`, `compositeScore < 0.30`, or empty/short quote.
- **`explainRetrieval(run, { language?: 'tr' | 'en' })`** — pure, sync. Returns `{ summary, steps, reasoning, warnings }` with Turkish templates as the default.

## 7. Audit & persistence

### 7.1 `RetrievalRunStep`

```ts
export type RetrievalStage =
  | 'expand_query' | 'fts_search' | 'vector_search' | 'source_adapter_search'
  | 'precedent_search' | 'normalize' | 'rerank'
  | 'score_relevance' | 'score_authority' | 'score_freshness'
  | 'flag_confidence' | 'build_citations' | 'finalize';

export interface RetrievalRunStep {
  stage: RetrievalStage;
  ordinal: number;
  startedAt: string;        // ISO 8601
  finishedAt: string;
  durationMs: number;
  counts: { in: number; out: number; dropped: number };
  explanation: string;
  details?: Record<string, unknown>;
  notes?: Record<string, unknown>;
}
```

### 7.2 `RetrievalRun`

```ts
export type RetrievalApiKind =
  | 'search_legislation' | 'search_precedents'
  | 'retrieve_for_matter' | 'retrieve_for_petition_section';

export interface RetrievalRun {
  runId: string;
  kind: RetrievalApiKind;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  query: { original: string; expanded: string[]; domain?: LegalDomain; matterId?: string };
  filters: RetrievalFilters;
  config: RetrievalConfigSnapshot;
  steps: RetrievalRunStep[];
  resultIds: number[];
  confidence: ConfidenceReport;
  heuristicsVersion: '1.0';
  summary: string;
}
```

### 7.3 Recording rules

- Stages call `recorder.record(step)`; the recorder is the only mutable state.
- Partial run is captured on stage throws; caller receives `err(InternalError)`
  with `details.partialRunId`.
- The recorder flushes via `recorder.flush()` → `RetrievalService` returns the
  run as part of `RetrievalApiResult.run`.

### 7.4 Persistence

- One additive migration: `ALTER TABLE audit_log ADD COLUMN retrieval_run JSONB`.
- One additive function in `packages/database/src/repositories/audit.ts`:
  `recordRetrievalRun(db, { run, userId?, matterId? })`.
- `RetrievalService` does **not** persist directly; the app boundary
  (`agent-engine`, HTTP handler, MCP tool) decides what to persist.

### 7.5 Runbook — `docs/runbooks/debug-retrieval.md`

Three operator questions:

1. **"A retrieval returned nothing — what do I check?"**
   - Read `run.steps` to find the last successful stage.
   - Check `confidence.flags` for `weak_source_support`.
   - Check matter domain vs. `filters.domain` mismatch.

2. **"A retrieval returned wrong sources — how do I trace why?"**
   - For each row, read `row.reasoning` and `row.surface[]`.
   - For each flag, read `confidence.evidence[flag]`.
   - Use `RunRecorder.flush()` at any stage for a partial run.

3. **"A specific score looks wrong — how is it calculated?"**
   - `relevanceScore` — §5.1; `row.reasoning` records contributing surfaces.
   - `authorityScore` — §5.2; `row.sourceMeta` records `isActive` / `officialIdentifier` / `canonicalUrl`.
   - `freshnessScore` — §5.3; `publishedAt` and `effectiveTo` in `row.sourceMeta`.

The runbook also lists the **known limitations**:

- `conflicting_source` is heuristic (v1 marker list), not semantic.
- `TR_DOMAIN_KEYWORDS` is the only domain language; English not supported.
- `MockRerankerAdapter` is identity — reranker signals are inert in tests.

## 8. Tests (the 6 listed in the spec, plus a few coverage-critical extras)

| # | Test | File |
|---|---|---|
| 1 | Search legislation by keyword | `api/__tests__/search-legislation.test.ts` |
| 2 | Retrieve source chunks for spam calls / IYS matter | `api/__tests__/iys-spam-calls.test.ts` |
| 3 | Build citations | `api/__tests__/build-citations.test.ts` |
| 4 | Handle no result gracefully | `api/__tests__/no-result.test.ts` |
| 5 | Flag low confidence | `api/__tests__/low-confidence.test.ts` |
| 6 | Combine legal source and precedent result | `api/__tests__/combined.test.ts` |
| + | Pure-function unit tests for scoring / flags / normalize / expansion | `scoring/__tests__/`, `pipeline/__tests__/` |
| + | Adapter shape tests (each adapter instantiated + returns `Result`) | `adapters/<area>/__tests__/` |

The IYS test uses a real `LegalMatter` (built from the
`examples/iys-spam-bank-calls.json` fixture) to ensure the matter-aware
expansion actually surfaces the right keywords.

## 9. Out of scope (this milestone)

- Real network adapters for mevzuat.gov.tr / Yargıtay / Danıştay / AYM (use
  `FixtureAdapter` from `legal-sources`).
- Real LLM-based reranker (`MockRerankerAdapter` only).
- A real `PostgresFullTextSearchAdapter` against a live database (the adapter
  class ships with SQL; an integration test against the dev DB is added if
  `RUN_DB_TESTS=1` is set).
- LLM-augmented confidence validation (future flag `llm_validated`).
- Streaming / token-by-token retrieval.
- Multi-tenancy isolation in the RAG layer.

## 10. Acceptance criteria

- `pnpm -F @hukukos/rag typecheck` → 0 errors.
- `pnpm -F @hukukos/rag lint` → 0 errors / 0 warnings.
- `pnpm -F @hukukos/rag test` → all 6 listed tests + extras pass.
- `pnpm -F @hukukos/rag build` → emits `dist/`.
- `HybridRetriever` and the existing `packages/agent-engine` keep their
  typecheck and tests passing.
- `docs/architecture/rag.md` exists and cross-links the new types and the
  runbook.
- `docs/runbooks/debug-retrieval.md` exists and answers the three operator
  questions.
