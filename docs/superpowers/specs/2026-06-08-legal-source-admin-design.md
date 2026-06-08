# Legal Source Admin and Updating System — Vertical MVP Design

**Date:** 2026-06-08
**Status:** Approved (design phase complete; implementation plan pending via writing-plans skill)
**Supersedes:** none
**Related:** docs/superpowers/specs/2026-06-05-hukukos-web-foundation-design.md, docs/superpowers/specs/2026-06-07-precedent-analyst-design.md

## 0. Summary

This spec delivers a **vertical MVP** for the HukukOS legal-source admin and updating system: five features end-to-end — source registry view, manual upload, sync trigger + history, re-index, enable/disable. It builds strictly on the existing mature connector layer (`packages/legal-sources`) without redesigning it. All ingestion flows through a single new BullMQ queue (`source-sync`) and a single handler that reuses `BaseConnector.ingest()`. The UI is admin-only, mounted under `/kaynak-yonetimi`, polling a per-source run detail endpoint. Manual upload is just another connector type — `manual_upload` — not a special path. Real-network connectors and per-document fan-out are explicitly deferred.

The implementer must read this spec top-to-bottom before opening files. The connector layer (`packages/legal-sources`) is treated as a black box whose only entry point the worker uses is `BaseConnector.ingest()`. All new code lives in `packages/database`, `apps/worker`, `apps/api`, and `apps/web`. No changes to `packages/legal-sources`, `packages/rag`, `packages/agent-engine`, `packages/auth`, or `packages/document-generator` are required by this MVP, with one exception: the `User.role` enum gains `'admin'` (additive), and the seed script in `packages/database` creates the dev admin user.

## 1. Decisions Locked During Brainstorming

Each row below is a user-confirmed decision from a brainstorming `AskUserQuestion` exchange. The implementer must not re-litigate these.

| # | Question | User's answer |
|---|---|---|
| 1 | Scope of phase | **Vertical MVP** — 5 features end-to-end: source registry view, manual upload, sync trigger + history, re-index, enable/disable. Defers: official/unofficial toggle as a polish item is INCLUDED (small column); freshness dashboard INCLUDED (simple aggregate); explicit health check page deferred (badge only); error-log UI uses `sync_runs` JSONB, no separate page. |
| 2 | Sync sources | **Manual + fixtures only** — no outbound HTTP this phase. All Turkey placeholder configs stay disabled. |
| 3 | Access control | **Admin-only** — new `requireAdmin` middleware. Non-admin gets 403 / redirect. |
| 4 | Upload UX | **Direct publish** — uploaded files ingested straight into `legal_source_documents` + chunks. No staging table. |
| 5 | Pipeline shape | **Approach 1** — single `source-sync` BullMQ queue, single handler reusing `BaseConnector.ingest()`. 6 spec phase names appear as `SyncPhase` enum + `sync_run.steps[]` JSONB entries — NOT as 6 queues. |

### 1.1 Sub-decisions captured in this document

These were not separate `AskUserQuestion` items but were resolved inline during the brainstorm and confirmed by the user before this spec was written. The implementer treats them as locked.

- **Re-index flow uses the same `source-sync` queue and the same handler.** The handler detects `mode === 'reindex'` and forces chunk recomputation by deleting the existing `legal_source_chunks` for the document before re-inserting (this is the natural outcome of `persistDocument` when checksum changes; for reindex the connector is bypassed for `discover()` and the existing documents in the source are re-pulled from the source's static reference set if available, otherwise re-discovered).
- **`is_official` column is added; `is_active` is not touched.** The legacy `is_active varchar(8)` smell is recorded as tech debt (see §12 and §13) but not fixed.
- **Upload size cap is 50 MB** (matches the existing fastify multipart default for the rest of the project; tightened in a future phase if needed).
- **Polling interval is 2 seconds** while a run is in flight. The hook disables polling once the run is terminal. No SSE in this phase.
- **No `acknowledge` UI for the Turkey placeholder configs.** They stay `acknowledged: false` in the catalog; the admin UI does not surface them as runnable. The connector registry registers them so `connectorMissing` returns `false` for them, but the worker blocks their fetch at the connector level. This is a deliberate UX decision (do not invite admins to enable sources that aren't ready).

## 2. Architecture Overview

### 2.1 Three layers, one responsibility each

**Top layer — Web admin.** A new page set under `/kaynak-yonetimi` calls `/v1/admin/sources/*` with an admin JWT. All page-level routing lives in the existing `(app)` layout (i.e., it inherits the same shell, auth gate, and audit middleware as the rest of the workspace). The page list, table, detail, modals, and hooks are detailed in §6.

**Middle layer — API.** New routes under `routes/admin/sources/` (mounted under `/v1/admin`) are gated by `requireAuth` followed by `requireAdmin`. The container changes wire `ConnectorRegistry` (which today is un-wired) and a new `Queue<SourceSyncJob>`. The API never runs ingestion synchronously; it always enqueues and returns `202 Accepted` with a `runId`.

**Bottom layer — Worker.** The existing worker gains one new queue (`source-sync`) and one new processor (`handleSourceSync`). The processor is a thin orchestrator around `BaseConnector.ingest()` — no new fetch / normalize / chunk / validate logic is written here. The worker reuses the existing `Database` connection and the same `Logger` it already uses for the document-generation worker.

### 2.2 Diagram

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  apps/web  — /kaynak-yonetimi  (admin only)                                  │
│   LegalSourcesPage   SourceDetailPage                                        │
│   source-table       source-sync-timeline   source-health-badge              │
│   source-freshness-panel   add-source-modal   manual-upload-form             │
└────────────────────────────┬─────────────────────────────────────────────────┘
                             │  TanStack Query + Zod
                             ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  apps/api  — routes/admin/sources/*.ts  (requireAuth + requireAdmin)         │
│   GET    /v1/admin/sources                       list sources                 │
│   POST   /v1/admin/sources                       create source                │
│   GET    /v1/admin/sources/:id                   source detail                │
│   PATCH  /v1/admin/sources/:id                   enable/disable + meta        │
│   POST   /v1/admin/sources/:id/sync              enqueue sync                 │
│   POST   /v1/admin/sources/:id/reindex           enqueue reindex              │
│   POST   /v1/admin/sources/:id/upload            enqueue manual upload        │
│   GET    /v1/admin/sources/:id/sync-runs         list runs                    │
│   GET    /v1/admin/sources/:id/sync-runs/:runId  run detail (polled)          │
│   GET    /v1/admin/sources/health                aggregate health             │
│   GET    /v1/admin/sources/:id/documents         document list                │
└────────────────────────────┬─────────────────────────────────────────────────┘
                             │  BullMQ
                             ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  apps/worker                                                                │
│   Queue: QUEUE_NAMES.sourceSync = 'source-sync'                             │
│   Processor: handleSourceSync({ db, registry, log }) → SyncRunSummary       │
│   (concurrency: 2)                                                          │
└────────────────────────────┬─────────────────────────────────────────────────┘
                             │  reuses
                             ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  packages/legal-sources/connectors                                          │
│   BaseConnector.ingest() — chains fetch → normalize → checksum →            │
│     metadata → chunk → validate; returns SourceDocument                      │
│   ConnectorRegistry — register/get/require/list/snapshot/by*                │
│   ConnectorType: static_html | static_pdf | sitemap |                       │
│     manual_upload | api_json | official_search_page_placeholder |           │
│     local_fixture                                                           │
│   Active in this phase: local_fixture, manual_upload (8 Turkey configs       │
│     remain registered but blocked at fetch time by terms acknowledgement)   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 2.3 Key design rules

The implementer must read these as contract. Any PR that violates one is rejected in review.

1. **The connector layer is the contract.** New legal sources are added by writing a connector config (and optionally a connector class). They are NEVER added by modifying RAG core, the API, the worker, or the UI. This is enforced because the API only ever calls `ConnectorRegistry.require(sourceId).ingest(...)` via the worker. There is no per-source code path in the API or worker.
2. **`ConnectorRegistry` is wired into `AppContainer` alongside the existing `SourceRegistry`.** They remain orthogonal: `SourceRegistry` is read-side (list, by-jurisdiction, etc.); `ConnectorRegistry` is ingest-side (get connector, run sync). The two are not merged.
3. **The API never runs ingestion synchronously.** All sync triggers — `POST /sync`, `POST /reindex`, `POST /upload` — enqueue a job and return `202 Accepted` with `runId`. The worker is the only place ingestion runs.
4. **Manual upload is a connector type, not a special path.** An upload is a sync run whose connector is `manual_upload` and whose `discover()` is bypassed (the discovery is passed in as part of the job payload). The API persists the file to `UPLOAD_DIR`, then enqueues; the worker reads the file via the connector.
5. **Six spec phase names live as a `SyncPhase` enum and `sync_run.steps[]` JSONB entries** — they are NOT six separate BullMQ queues. A failed `normalize` step does not require a separate queue; it is recorded in `steps[]` and the run is marked `failed` or `partial` per §3.3.
6. **All write paths are owned by the worker.** The API is read-only against `legal_source_documents` and `legal_source_chunks`; the only writes the API performs are against `legal_sources` (PATCH for enable/disable + meta) and `legal_source_sync_runs` (insert of the `pending` row). The API never calls `persistDocument` directly. This is enforced by code review and by the simple fact that `AppContainer.sourceQueue` is the only handle the API has on the ingestion path.
7. **The admin UI is the only consumer of admin endpoints.** The web client uses the same TanStack Query + Zod pattern as the rest of the app. No server-side rendering is added in this phase; the page set is client-rendered inside the existing `(app)` layout.
8. **Errors flow through the existing `registerErrorHandler` middleware.** No new error infrastructure. Every error response follows the project standard `{ error: { code, message, details?, requestId } }`. The `requestId` is added by the existing middleware and is the join key for the audit log.
9. **The `ConnectorRegistry` is built once at API / worker startup** and treated as read-only thereafter. Hot-reloading the registry (e.g., to pick up a newly added connector without a server restart) is explicitly out of scope for the MVP and is mentioned only in the deferred list (§13).

### 2.4 Why a single queue, not six

The brainstorming surfaced this question explicitly. The user-locked answer is "Approach 1 — single `source-sync` queue, single handler reusing `BaseConnector.ingest()`" with the six phase names as a `SyncPhase` enum and `sync_run.steps[]` JSONB entries.

The reasoning, captured here so a future implementer does not re-litigate it:

- **The connector already owns fetch / normalize / checksum / metadata / chunk / validate** as a single `ingest()` call. Splitting them into six queues would require re-implementing the connector's internal pipeline, which is exactly what the spec rules out.
- **The six phases are a UI affordance, not an execution concern.** The timeline on the source detail page needs six rows; the run row needs six `SyncPhaseStep` entries. The worker can record all six with three lines of code (`endPhase` after `discover`, then a loop for the rest) — see §4.2.
- **A single queue keeps the worker's failure semantics simple.** One job, one run row, one terminal status. Per-phase retry is not in the MVP and would need a more complex job-graph (e.g., BullMQ's "flows" feature) if added later.
- **A single queue also keeps the operator's mental model simple.** "How is my source doing?" → look at the last run. "What did each phase do?" → look at the run detail. No job-graph visualization is needed.

## 3. Data Model

### 3.1 New table: `legal_source_sync_runs`

A single new table captures every sync attempt — manual, scheduled (future), upload, or reindex. One row per run.

```ts
export const legalSourceSyncRuns = pgTable(
  'legal_source_sync_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => legalSources.id, { onDelete: 'cascade' }),
    mode: varchar('mode', { length: 16 }).notNull(),     // 'sync' | 'reindex' | 'upload'
    triggeredByUserId: uuid('triggered_by_user_id'),
    status: varchar('status', { length: 16 }).notNull(), // 'pending'|'running'|'succeeded'|'failed'|'partial'
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    steps: jsonb('steps').$type<SyncPhaseStep[]>().notNull().default([]),
    docsDiscovered: integer('docs_discovered').notNull().default(0),
    docsIngested: integer('docs_ingested').notNull().default(0),
    docsChanged: integer('docs_changed').notNull().default(0),
    docsFailed: integer('docs_failed').notNull().default(0),
    error: jsonb('error').$type<{ code: string; message: string } | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    sourceIdx: index('legal_source_sync_runs_source_idx').on(t.sourceId),
    statusIdx: index('legal_source_sync_runs_status_idx').on(t.status),
    startedIdx: index('legal_source_sync_runs_started_idx').on(t.startedAt.desc()),
  }),
);
```

**Notes on column choices:**

- `mode varchar(16)` matches the project's preference for narrow string enums over PG `ENUM` types (matches `legal_sources.is_active` style). Validation is at the application layer via the `SyncMode` TS type.
- `triggeredByUserId` is nullable because future scheduled/cron runs (deferred) have no user.
- `steps` is `jsonb` not a separate `legal_source_sync_run_steps` table. The MVP reads the array directly. If query performance on per-phase errors becomes a problem, §13 item 6 is the follow-up.
- `error` is `jsonb` so the run-level error carries both `code` and `message` in one column without needing a separate error-code table.
- `ON DELETE CASCADE` from `source_id` is intentional: if a source is ever hard-deleted (out of scope, but defensible), its runs go with it.
- The three indexes match the three query patterns: (a) list runs for a source, (b) filter by status (for the health aggregate), (c) order by recency (for "last run" calculations and pagination).

### 3.2 Enums and types

**`SyncPhase` enum** — six values, in pipeline order. The order is part of the contract: the worker's `endPhase` calls go in this exact order (§4.2).

```ts
export const SYNC_PHASES = [
  'discover',
  'fetch',
  'normalize',
  'chunk',
  'index',
  'validate',
] as const;
export type SyncPhase = (typeof SYNC_PHASES)[number];
```

**`SyncPhaseStep` shape** — what gets appended to `sync_run.steps[]` for each phase:

```ts
export type SyncPhaseStep = {
  phase: SyncPhase;
  startedAt: string;        // ISO
  finishedAt?: string;      // ISO
  status: 'pending' | 'running' | 'succeeded' | 'failed';
  docCount?: number;        // number of docs in flight when phase ended
  error?: { code: string; message: string };
};
```

The `steps` array on a run is append-only and ordered by phase index. The UI uses this array to render the 6-row timeline on the source detail page. The order is also used by the API's "is this run still in progress?" check.

**`SyncMode` type:**

```ts
export type SyncMode = 'sync' | 'reindex' | 'upload';
```

**`SyncRunStatus` type:**

```ts
export type SyncRunStatus = 'pending' | 'running' | 'succeeded' | 'partial' | 'failed';
```

### 3.3 Status taxonomy

The terminal statuses are mutually exclusive; the implementer must follow this decision tree when calling `markSucceeded` / `markFailed`:

`pending` — job is queued in BullMQ, the worker has not yet picked it up. The API sets this on insert. The worker promotes it to `running` on first `markRunning` call.

`running` — the worker handler is mid-flight (between `markRunning` and terminal). Only the worker sets this.

`succeeded` — every discovered document was ingested without per-doc error AND no phase-level error. `markSucceeded` sets this when `summary.failed === 0` and the run finished the `validate` step.

`partial` — at least one document was ingested AND at least one document failed (or one phase-level error occurred after some ingest succeeded). `markSucceeded` sets this when `summary.failed > 0` but `summary.ingested > 0`.

`failed` — zero documents were ingested OR the run failed at the phase / connector level before any ingest succeeded. `markSucceeded` sets this when `summary.ingested === 0` and `summary.failed > 0`; `markFailed` sets this on phase/connector-level errors.

### 3.4 One column added to `legal_sources`

```ts
is_official: boolean('is_official').notNull().default(true),
```

**Backfill:** default `true` for all existing rows. Existing legal-source rows are all official placeholders or fixtures, so `true` is the safe default. The migration explicitly backfills with `true` so the default doesn't matter for new vs. old rows.

**Tech-debt note (do NOT fix here):** the existing `is_active varchar(8)` column stores the literal strings `'true'` / `'false'` rather than a boolean. This is a known smell in the catalog. The API parses the string at the boundary (in the route handler / Drizzle mapping) and exposes it as a boolean in the JSON response. The same string format is preserved in the DB. Out of scope for this phase. Mentioned again in §12 and §13.

### 3.5 Features that intentionally do NOT get a new table

- **Source error log** → lives in `legal_source_sync_runs.steps[].error` (per-phase) and `legal_source_sync_runs.error` (run-level top-level error). The UI reads these JSONB fields directly. No `legal_source_sync_errors` table.
- **Source health** → computed in real time from `legal_source_sync_runs` via aggregate SQL. No `legal_source_health` table.
- **Checksum history** → the existing `legal_source_documents.checksum varchar(64)` column is sufficient for "did this document change?". No `legal_source_document_revisions` table. The `published_at` and `updated_at` columns on `legal_source_documents` are also sufficient for the "view changed documents" UI affordance.
- **Re-index queue** → same `legal_source_sync_runs` table with `mode = 'reindex'`. No separate table for reindex runs.
- **Admin user roles** → no new `roles` / `user_roles` table. The `User.role` enum gains `'admin'` (additive migration). All current users default to their existing role; one new `admin@hukukos.local` user is created in the dev seed.

### 3.6 Migration

One new Drizzle migration file:

```
packages/database/migrations/0002_legal_source_sync_runs.sql
```

It performs four actions in this order:

1. `ALTER TABLE users ADD COLUMN role_new varchar(16) NOT NULL DEFAULT 'lawyer';` — adds the new role column with a default of `lawyer` for safety. (Existing users keep their existing role via a backfill step.)
2. `UPDATE users SET role_new = role WHERE role IS NOT NULL;` — carries over the existing role if the column already exists. The implementer must check the current `users` schema; if `role` doesn't exist yet, this step is a no-op. (In the current codebase, `users.role` does not exist; the `User` type carries a `role` field but the DB column may or may not. The migration must be idempotent against the current state.)
3. `CREATE TABLE legal_source_sync_runs (...)` per §3.1 DDL, including the three indexes.
4. `ALTER TABLE legal_sources ADD COLUMN is_official boolean NOT NULL DEFAULT true;` and an explicit `UPDATE legal_sources SET is_official = true;` (idempotent, makes the backfill visible in the migration).

The migration is hand-written SQL (Drizzle kit is not required; the project mixes both styles and a single SQL file is fine here). The schema in `packages/database/src/schema.ts` mirrors the DDL so Drizzle's type inference matches.

### 3.7 Down-migration / rollback notes

The migration is additive and idempotent. A down-migration is not provided in this phase because the project does not yet use a strict migration tool with up/down symmetry. If a rollback is needed in dev, the operator can:

```sql
DROP TABLE IF EXISTS legal_source_sync_runs;
ALTER TABLE legal_sources DROP COLUMN IF EXISTS is_official;
```

These statements are safe to run on a dev DB; the `IF EXISTS` guards make them no-ops if the up-migration was not applied. The dev `legal_source_documents` and `legal_source_chunks` tables are untouched, so dropping `legal_source_sync_runs` does not lose any ingested data.

For production, the rule is: do not roll back this migration. If a problem is found, ship a forward-fix migration. This matches the project's general stance on migrations (no destructive down-migrations in production).

### 3.8 Sample queries (for the implementer to reference)

**Q1. Last run for each source (powers the `lastRunStatus` and `lastRunAt` columns on the list):**

```sql
SELECT DISTINCT ON (s.id)
  s.id AS source_id,
  r.status AS last_run_status,
  r.started_at AS last_run_at
FROM legal_sources s
LEFT JOIN legal_source_sync_runs r ON r.source_id = s.id
ORDER BY s.id, r.started_at DESC NULLS LAST;
```

**Q2. Source health aggregate (powers `/v1/admin/sources/health`):**

```sql
SELECT
  s.id AS source_id,
  s.code,
  s.name,
  (SELECT status FROM legal_source_sync_runs r
     WHERE r.source_id = s.id ORDER BY r.started_at DESC LIMIT 1) AS last_run_status,
  (SELECT started_at FROM legal_source_sync_runs r
     WHERE r.source_id = s.id ORDER BY r.started_at DESC LIMIT 1) AS last_run_at
FROM legal_sources s
WHERE s.is_active = 'true'
ORDER BY s.name;
```

**Q3. Document list for a source (powers `/v1/admin/sources/:id/documents`):**

```sql
SELECT
  d.id,
  d.official_identifier AS external_id,
  d.title,
  d.checksum,
  d.published_at,
  d.updated_at,
  COUNT(c.id) AS chunk_count
FROM legal_source_documents d
LEFT JOIN legal_source_chunks c ON c.document_id = d.id
WHERE d.source_id = $1
  AND ($2::timestamptz IS NULL OR d.updated_at < $2)
GROUP BY d.id
ORDER BY d.updated_at DESC
LIMIT $3;
```

**Q4. Stale sources (used by the operator to drive the freshness panel):**

```sql
SELECT
  s.id,
  s.code,
  s.name,
  MAX(r.started_at) AS last_run_at
FROM legal_sources s
LEFT JOIN legal_source_sync_runs r ON r.source_id = s.id
WHERE s.is_active = 'true'
GROUP BY s.id, s.code, s.name
HAVING MAX(r.started_at) < NOW() - INTERVAL '7 days' OR MAX(r.started_at) IS NULL;
```

## 4. Worker Pipeline

### 4.1 Queue addition

In `apps/worker/src/queue.ts`:

```ts
export const QUEUE_NAMES = {
  documentGeneration: 'document-generation',
  sourceSync: 'source-sync',
} as const;

export interface SourceSyncJob {
  runId: string;
  sourceId: string;
  mode: 'sync' | 'reindex' | 'upload';
  upload?: {
    filename: string;
    contentType: string;
    storagePath: string;
    discovery: SourceDocumentDiscovery;
  };
}
```

The `upload` block is only present when `mode === 'upload'`. The other two modes ignore it. `SourceDocumentDiscovery` is an existing type in `packages/legal-sources` and is what `BaseConnector.discover()` returns. The worker validates the shape of `upload.discovery` at the top of the handler and fails fast with `code='UPLOAD_PAYLOAD_INVALID'` if it is missing or malformed.

### 4.2 The processor

New file `apps/worker/src/processors/source-sync.ts` exports `handleSourceSync(deps)`:

```ts
export function handleSourceSync(deps: {
  db: Database;
  registry: ConnectorRegistry;
  log: Logger;
}): (job: Job<SourceSyncJob>) => Promise<SyncRunSummary> {
  return async (job) => {
    const { runId, sourceId, mode, upload } = job.data;
    const repo = new SyncRunRepository(deps.db);
    await repo.markRunning(runId);

    const connector = deps.registry.get(sourceId);
    if (!connector) {
      await repo.markFailed(runId, { code: 'CONNECTOR_NOT_FOUND', message: sourceId });
      throw new Error(`No connector for ${sourceId}`);
    }

    await repo.startPhase(runId, 'discover');
    const discoveries = mode === 'upload'
      ? [upload!.discovery]
      : await connector.discover().then((r) => r.ok ? [...r.value] : []);
    await repo.endPhase(runId, 'discover', { docCount: discoveries.length });

    let ingested = 0, changed = 0, failed = 0;
    for (const d of discoveries) {
      const result = await connector.ingest(d);
      if (!result.ok) { failed++; await repo.recordDocError(runId, d.externalId, result.error); continue; }
      const doc = result.value;
      const wasChanged = await persistDocument(deps.db, doc);
      ingested++; if (wasChanged) changed++;
    }

    for (const p of ['fetch','normalize','chunk','index','validate'] as const) {
      await repo.endPhase(runId, p, { docCount: ingested });
    }

    const summary = { ingested, changed, failed, discovered: discoveries.length };
    await repo.markSucceeded(runId, summary);
    return summary;
  };
}
```

### 4.3 Per-phase semantics (important)

The handler above calls `endPhase` for `discover` explicitly, then for `fetch` / `normalize` / `chunk` / `index` / `validate` in a loop after ingestion completes. This matches the real semantics: the connector does fetch/normalize/chunk/index/validate internally (it owns those steps); the worker observes them as a single logical phase after `discover`.

The `endPhase` calls for `fetch` through `validate` are recorded in the run row with `docCount = ingested` (the number of docs that survived the loop). This is enough for the UI timeline; the per-doc breakdown is available via `docsIngested` / `docsChanged` / `docsFailed` on the run row.

If a connector returns `Result.err` from `ingest()`, the worker records a per-doc error via `recordDocError` and continues to the next document. It does not abort the whole run. This is what enables `partial` runs.

### 4.4 `SyncRunRepository`

Lives at `apps/worker/src/repositories/sync-run.ts` (and is exposed read-side to the API in §5.5):

- `markRunning(runId)` — sets `status='running'`, `startedAt=now()`. Called once at the top of the handler.
- `startPhase(runId, phase)` — appends a `SyncPhaseStep` with `status='running'`, `startedAt=now()`. The `phase` is the only step metadata; `docCount` and `error` are filled in by `endPhase`.
- `endPhase(runId, phase, { docCount })` — finds the matching `running` step in `steps[]`, sets `finishedAt=now()`, `status='succeeded'`, `docCount`. Throws if no matching `running` step exists (programming error).
- `markFailed(runId, error)` — sets `status='failed'`, `finishedAt=now()`, `error`. Called on connector-not-found and similar terminal failures.
- `markSucceeded(runId, summary)` — sets `status` per §3.3 decision tree: `succeeded` if `summary.failed === 0`, `partial` if `summary.failed > 0 && summary.ingested > 0`, `failed` if `summary.ingested === 0 && summary.failed > 0`. Also sets `finishedAt=now()` and the four counter columns.
- `recordDocError(runId, externalId, error)` — increments `docsFailed` and stores the per-doc error in an in-memory buffer flushed to `error.error` (overwriting any prior). In the MVP, per-doc errors are summarized in the run-level `error` field; explicit per-doc error rows are deferred to a follow-up phase — see §13 item 6. The `externalId` is logged at `warn` level for operator visibility.

### 4.5 `persistDocument(db, doc)` contract

This is the only new write path the worker adds on top of the existing connector. Its contract:

- Look up an existing document by `(source_id, official_identifier)` (or by `documentId` if the connector sets it).
- If checksum unchanged (existing row matches the new doc's `checksum`): return `false` (no change).
- If row exists with a different checksum: `UPDATE` the document row, `DELETE` all `legal_source_chunks` for that `document_id`, `INSERT` new chunks. Return `true` (changed).
- If no row exists: `INSERT` the document row, `INSERT` the new chunks. Return `true` (changed).
- The whole lookup + write is wrapped in a transaction (`db.transaction(async (tx) => { ... })`).
- Idempotent retry uses Drizzle's `.onConflictDoUpdate` on `(source_id, official_identifier)` so BullMQ's at-least-once delivery is safe.

Signature: `persistDocument(db: Database, doc: SourceDocument): Promise<boolean>`.

The function is exported from `apps/worker/src/persistence/persist-document.ts` and is unit-tested independently (a 4th worker test, in addition to §4.7).

### 4.6 Worker wiring

In `apps/worker/src/index.ts`:

```ts
const sourceSyncWorker = new Worker(
  QUEUE_NAMES.sourceSync,
  handleSourceSync({ db, registry, log }),
  { connection, concurrency: 2 },
);
```

The existing `documentGeneration` worker is not modified. The new queue is added alongside it. The `connection` and `log` variables are the same ones used by the existing worker.

On worker startup, the `index.ts` also calls `db.healthCheck()` (existing helper) and `registry.list()` so any misconfiguration is surfaced in the log at boot. If the registry is empty, the worker logs a `warn` and continues — the API will surface `connectorMissing` per row and the operator can act.

### 4.7 Worker tests (minimum 4)

1. **Happy path with `local_fixture`.** Enqueue a `source-sync` job for a `local_fixture` source, run the handler against a test DB, assert the run ends `succeeded` and a document row + chunk rows exist.
2. **Connector-error path.** Use a mock connector whose `ingest()` returns `Result.err(...)`. Assert the run ends `failed` (or `partial` if other docs succeeded) and `docsFailed` increments.
3. **Re-index path.** Run a sync, mutate the fixture's content, run a reindex with the same `sourceId`. Assert the second run ends `succeeded`, the document's `checksum` is updated, the old chunks are gone, and `docsChanged >= 1`.
4. **Upload path.** Synthesize a `SourceDocumentDiscovery`, write a file to `storagePath`, enqueue with `mode='upload'`. Assert the `manual_upload` connector is invoked, the file is read, and the document is ingested.
5. **Idempotent re-run** (bonus). Run a sync twice with no fixture changes. Assert the second run ends `succeeded` with `docsChanged === 0` and the chunk count is unchanged.

### 4.8 Worker error codes

The worker surfaces a small, fixed set of error codes. They are stored in `legal_source_sync_runs.error.code` and surfaced in the UI.

| Code | Meaning | When it fires | UI behavior |
|---|---|---|---|
| `CONNECTOR_NOT_FOUND` | The `ConnectorRegistry` has no entry for the `sourceId`. | Handler top — before any work. | Run row shows red badge, "Senkronla" action disabled in UI (registry rebuild needed). |
| `CONNECTOR_FETCH_FAILED` | The connector's `discover()` returned a non-OK result. | During `discover` phase. | Run row shows red badge; per-doc errors empty. |
| `CONNECTOR_TOS_NOT_ACKNOWLEDGED` | The connector is the `official_search_page_placeholder` and the source's `acknowledged` is false. | During `fetch` phase (or `discover`, depending on the connector). | Run row shows red badge; message is "Bu kaynak için kullanım koşulları henüz kabul edilmedi" (Turkish). |
| `UPLOAD_PAYLOAD_INVALID` | The upload's `meta.discovery` is missing or malformed. | Handler top, before `markRunning` succeeds. | Run row shows red badge; the upload form is expected to validate before submission, so this is a defensive error. |
| `INGEST_FAILED` | The connector's `ingest()` returned `Result.err` for a specific document. | During the per-document loop. | Run row may end `partial` (other docs succeeded) or `failed` (all failed). |
| `DB_WRITE_FAILED` | `persistDocument` threw. | During the per-document loop. | Run row may end `partial` (other docs succeeded) or `failed`. The thrown error is logged at `error` level. |
| `UNEXPECTED` | An uncaught exception (e.g., a programming error). | Anywhere in the handler. | Run row shows red badge; full stack is logged. The BullMQ job is marked `failed` and (per the default config) retried up to 3 times with exponential backoff. |

The handler's top-level `try / catch` (added implicitly by BullMQ's worker wrapper) catches anything not handled explicitly and surfaces it as `UNEXPECTED` with the original error message.

### 4.9 Worker boot sequence

When the worker process starts, it performs the following steps in order. Any failure is logged at `error` level and the process exits with code 1.

1. Connect to Postgres. If unreachable, log and exit.
2. Connect to Redis. If unreachable, log and exit.
3. Load env vars (`DATABASE_URL`, `REDIS_URL`, `UPLOAD_DIR`, `LOG_LEVEL`).
4. Build the `ConnectorRegistry` by calling `ConnectorRegistryBuilder.build()` (a new function in `packages/legal-sources/src/connectors/registry-builder.ts` that reads the catalog and instantiates connectors). If any connector throws during construction, log and exit.
5. Build the `SyncRunRepository` from the DB.
6. Register the `documentGeneration` worker (existing).
7. Register the `sourceSync` worker (§4.6).
8. Log "worker ready" with the queue names and the registered connector list.

This boot sequence is covered by a smoke test in the integration suite (§8.1).

### 4.10 Worker shutdown

On `SIGTERM` / `SIGINT`, the worker:

1. Stops accepting new jobs (calls `worker.pause()` on both workers).
2. Waits up to 30 seconds for in-flight jobs to complete.
3. Closes the DB and Redis connections.
4. Exits with code 0.

If the 30-second grace period elapses with in-flight jobs, the worker logs a `warn` and exits anyway. The in-flight jobs are marked `running` indefinitely in the DB; the next manual trigger re-creates a new run row (the old `running` row stays as historical record and is eventually aged out by an operator if desired).

## 5. API Surface

All routes are mounted under `/v1/admin` and gated by `requireAuth` (existing) followed by `requireAdmin` (new). Errors follow the project standard `{ code, message, details, requestId }`. JSON bodies are validated by Zod schemas in `apps/api/src/schemas/admin-sources.ts`. The web side mirrors these schemas hand-written at `apps/web/src/lib/api/schemas/admin-sources.ts` (matches existing pattern in the repo).

### 5.1 Route table

| Method | Path | Body / Query | Returns |
|---|---|---|---|
| GET | `/v1/admin/sources` | `?isActive=&isOfficial=&sourceType=` | `{ sources: AdminSourceSummary[] }` |
| POST | `/v1/admin/sources` | `{ code, name, sourceType, authority?, canonicalUrl?, description?, isOfficial? }` | `{ id }` — `400 CONNECTOR_NOT_FOUND` if no connector for `code` |
| GET | `/v1/admin/sources/:id` | — | `AdminSourceDetail` (source + last 10 runs + counts + connector info) |
| PATCH | `/v1/admin/sources/:id` | `{ isActive?, isOfficial?, description? }` | `AdminSourceSummary` |
| POST | `/v1/admin/sources/:id/sync` | `{}` | `{ runId, status: 'pending' }` — `202` |
| POST | `/v1/admin/sources/:id/reindex` | `{}` | `{ runId, status: 'pending' }` — `202` |
| POST | `/v1/admin/sources/:id/upload` | `multipart/form-data`: `file` + `meta` JSON | `{ runId, status: 'pending' }` — `202` |
| GET | `/v1/admin/sources/:id/sync-runs` | `?limit=&before=&status=` | `{ runs: SyncRunSummary[], nextCursor? }` |
| GET | `/v1/admin/sources/:id/sync-runs/:runId` | — | `SyncRunDetail` (full row including `steps[]`) |
| GET | `/v1/admin/sources/health` | — | `{ sources: SourceHealth[] }` (pure SQL aggregate) |
| GET | `/v1/admin/sources/:id/documents` | `?limit=&before=` | `{ documents: DocumentSummary[], nextCursor? }` |

### 5.2 Response shapes

**`AdminSourceSummary` shape:**

```ts
{
  id: string;
  code: string;
  name: string;
  sourceType: ConnectorType;
  jurisdiction: string;
  isActive: boolean;       // parsed from varchar 'true'/'false' (tech debt — see §3.4)
  isOfficial: boolean;
  lastRunStatus: 'pending' | 'running' | 'succeeded' | 'partial' | 'failed' | null;
  lastRunAt: string | null;
  documentCount: number;
  connectorMissing: boolean;  // see §12 risk: connector / catalog drift
}
```

**`AdminSourceDetail`** extends `AdminSourceSummary` with: `description`, `authority`, `canonicalUrl`, `last10Runs: SyncRunSummary[]`, `connectorInfo: { type: ConnectorType; acknowledged: boolean }`.

**`SyncRunSummary` shape:**

```ts
{
  id: string;
  mode: 'sync' | 'reindex' | 'upload';
  status: 'pending' | 'running' | 'succeeded' | 'partial' | 'failed';
  startedAt: string;        // ISO
  finishedAt: string | null;
  docsDiscovered: number;
  docsIngested: number;
  docsChanged: number;
  docsFailed: number;
}
```

**`SyncRunDetail`** is the full row: `SyncRunSummary` + `steps: SyncPhaseStep[]` + `error: { code: string; message: string } | null`.

**`SourceHealth` shape:**

```ts
{
  sourceId: string;
  code: string;
  name: string;
  lastRunStatus: 'pending' | 'running' | 'succeeded' | 'partial' | 'failed' | null;
  lastRunAt: string | null;
  ageHours: number | null;     // hours since lastRunAt, or null if never run
  isStale: boolean;            // ageHours > 168 (7 days) AND the source is isActive
}
```

**`DocumentSummary` shape:**

```ts
{
  id: string;
  externalId: string;          // the connector's id for the document
  title: string;
  checksum: string;
  publishedAt: string | null;
  updatedAt: string;
  chunkCount: number;
}
```

### 5.3 `requireAdmin` middleware

Add to `apps/api/src/middleware/auth.ts` (additive — does not modify existing `requireAuth`):

```ts
export function requireAdmin(req: FastifyRequest, reply: FastifyReply, done: HookHandlerDoneFunction) {
  if (req.user?.role !== 'admin') {
    return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'admin role required' } });
  }
  done();
}
```

The check is exactly ten lines (matches the user spec for a thin middleware). It does not log; the existing `apps/api/src/middleware/audit.ts` already auto-logs every request and is registered globally. The middleware is registered after `requireAuth` so `req.user` is guaranteed to be present.

### 5.4 Route mounting

```ts
app.register(async (admin) => {
  admin.addHook('preHandler', requireAuth);
  admin.addHook('preHandler', requireAdmin);
  await registerAdminSourceRoutes(admin, c);
}, { prefix: '/v1/admin' });
```

The `registerAdminSourceRoutes(admin, c)` function lives at `apps/api/src/routes/admin/sources/index.ts` and internally wires each of the 11 endpoints above. Fastify's `@fastify/multipart` plugin must be registered at the parent `app` level so the upload route can read `multipart/form-data`. The plugin is registered with `limits: { fileSize: 50 * 1024 * 1024 }` (50 MB cap).

### 5.5 Zod schemas

`apps/api/src/schemas/admin-sources.ts` exports:

- `CreateSourceBody` — `{ code: string, name: string, sourceType: ConnectorType, authority?: string, canonicalUrl?: string, description?: string, isOfficial?: boolean }`. Validates that `sourceType` is one of the 7 `ConnectorType` values and that `code` is a unique slug (regex: `^[a-z0-9][a-z0-9-]{1,63}$`). `code` must already be present in `ConnectorRegistry.list()` (validated at the route handler, not in the schema, so the error code is `CONNECTOR_NOT_FOUND` not `ZOD_ERROR`).
- `PatchSourceBody` — `z.object({ isActive: z.boolean().optional(), isOfficial: z.boolean().optional(), description: z.string().max(2000).optional() }).refine((v) => Object.keys(v).length > 0, { message: 'at least one field required' })` — at least one field must be present.
- `UploadMetaBody` — `{ filename: z.string().min(1).max(255), contentType: z.string().min(1).max(127), discovery: SourceDocumentDiscovery }`. The `file` field is read from the multipart stream separately.
- `ListQuery` — `{ isActive: z.enum(['true','false']).optional(), isOfficial: z.enum(['true','false']).optional(), sourceType: ConnectorType.optional() }`.
- `SyncRunListQuery` — `{ limit: z.coerce.number().int().min(1).max(100).default(20), before: z.string().datetime().optional(), status: SyncRunStatus.optional() }`.

### 5.6 Container additions

`apps/api/src/container.ts` (the `AppContainer` builder) gains:

```ts
connectors: ConnectorRegistry;
sourceQueue: Queue<SourceSyncJob> | null;
syncRunRepo: SyncRunRepository | null;
```

The builder seeds the connector registry with:

- `LocalFixtureConnector` (already exists in `packages/legal-sources/src/connectors/impl/local-fixture.connector.ts`)
- `ManualUploadConnector({ storageDir: env.UPLOAD_DIR })` (already exists; just needs DI)
- All 8 Turkey placeholder configs from `packages/legal-sources/src/connectors/configs/turkey/index.ts` — registered but their `acknowledged: false` flag continues to block real fetch. `local_fixture` is enabled by default for dev; Turkey configs are registered but their connector type is `official_search_page_placeholder` which returns `TOS_NOT_ACKNOWLEDGED` on `fetch()`.

`sourceQueue` is the BullMQ queue for `QUEUE_NAMES.sourceSync`, lazily created when the API process starts and Redis is reachable. The container builder logs and sets `sourceQueue = null` on Redis failure so the dev server can start without Redis (sync endpoints return `503` with `code='QUEUE_UNAVAILABLE'` in that case — explicit, not silent).

`syncRunRepo` is the same `SyncRunRepository` used by the worker, exposed read-side to the API so the GET endpoints don't need a separate query layer. The repository is shared (same file, same Drizzle instance); the worker and the API both `import` it from `apps/api/src/repositories/sync-run.ts` (note: in this MVP, the repository file lives under `apps/api/src/repositories/` even though the worker uses it; this avoids creating a new package and matches the project's existing pattern of cross-app sharing via the API package).

### 5.7 Endpoint behavior notes

- **GET `/v1/admin/sources`** — applies filters as DB `WHERE` clauses. Pagination is not added in this phase; the catalog is expected to be ≤ 100 rows in the MVP. The list is sorted by `name` ascending. If the catalog grows past 100, cursor pagination follows the same pattern as `sync-runs`.
- **POST `/v1/admin/sources`** — validates the connector exists, inserts a row in `legal_sources` with `is_active='true'` and `is_official=body.isOfficial ?? true`. Returns `{ id }`. The `id` is generated by Postgres (`uuid().defaultRandom()`).
- **GET `/v1/admin/sources/:id`** — joins `legal_sources` with the last 10 runs of `legal_source_sync_runs` (ordered by `startedAt DESC`). Computes `connectorMissing` and `connectorInfo` from `ConnectorRegistry`. Counts documents via `SELECT COUNT(*) FROM legal_source_documents WHERE source_id = $1`.
- **PATCH `/v1/admin/sources/:id`** — applies the patch to `legal_sources`. `isActive` is stored as the literal string `'true'` / `'false'` (legacy column type, see §3.4). Returns the updated `AdminSourceSummary`.
- **POST `/v1/admin/sources/:id/sync`** — inserts a `legal_source_sync_runs` row with `mode='sync'`, `status='pending'`, `triggeredByUserId=req.user.id`. Enqueues a `SourceSyncJob` with `runId, sourceId, mode='sync'`. Returns `202 { runId, status: 'pending' }`.
- **POST `/v1/admin/sources/:id/reindex`** — same as sync, but `mode='reindex'`. The worker handles the rest.
- **POST `/v1/admin/sources/:id/upload`** — reads the multipart `file` and `meta` fields. The `meta` field is JSON, validated against `UploadMetaBody`. The file is saved to `${UPLOAD_DIR}/${runId}/${filename}` (the `runId` is generated first so the path is stable). A run row is inserted with `mode='upload'`, `status='pending'`, and a `SourceSyncJob` is enqueued with `upload: { filename, contentType, storagePath, discovery }`. Returns `202 { runId, status: 'pending' }`.
- **GET `/v1/admin/sources/:id/sync-runs`** — paginates with `limit` (default 20, max 100) and `before` (cursor: ISO datetime of `startedAt`). Returns runs ordered by `startedAt DESC`. Includes `nextCursor` if there are more results.
- **GET `/v1/admin/sources/:id/sync-runs/:runId`** — returns the full row including `steps[]`. `404 NOT_FOUND` if the run does not exist or does not belong to the source.
- **GET `/v1/admin/sources/health`** — pure SQL aggregate:
  ```sql
  SELECT
    s.id AS source_id,
    s.code,
    s.name,
    (SELECT status FROM legal_source_sync_runs r
       WHERE r.source_id = s.id ORDER BY r.started_at DESC LIMIT 1) AS last_run_status,
    (SELECT started_at FROM legal_source_sync_runs r
       WHERE r.source_id = s.id ORDER BY r.started_at DESC LIMIT 1) AS last_run_at
  FROM legal_sources s
  WHERE s.is_active = 'true'
  ORDER BY s.name;
  ```
  `ageHours` and `isStale` are computed in the API layer from `lastRunAt`.
- **GET `/v1/admin/sources/:id/documents`** — paginates with `limit` (default 20, max 100) and `before` (cursor: ISO datetime of `updatedAt`). Returns documents ordered by `updatedAt DESC`. `chunkCount` is computed via a correlated subquery or a `LEFT JOIN` with `GROUP BY`.

### 5.8 API tests (minimum 5)

1. **admin-sources-list** — `GET /v1/admin/sources` returns the list; filter params work; `connectorMissing` is correctly computed for a source whose code is not in `ConnectorRegistry`.
2. **admin-sources-get-patch** — `GET /:id` returns detail; `PATCH /:id` updates `isActive` / `isOfficial` / `description`; an empty patch returns `400 EMPTY_PATCH`; a PATCH with an unknown `id` returns `404 SOURCE_NOT_FOUND`.
3. **admin-sources-sync** — `POST /:id/sync` creates a row in `legal_source_sync_runs` (status `pending`), enqueues a job (verified via a fake queue), returns `202` with `runId`.
4. **admin-sources-upload** — `POST /:id/upload` with multipart body persists the file to `UPLOAD_DIR`, creates a run row with `mode='upload'`, enqueues, returns `202`. Test asserts the file exists at the expected path.
5. **admin-sources-auth** — every route returns `403 FORBIDDEN` when called with a non-admin JWT. A supertest loop iterates all 11 endpoints.
6. **admin-sources-runs** — `GET /:id/sync-runs` returns the list with cursor pagination; `GET /:id/sync-runs/:runId` returns the full row including `steps[]`; `404 NOT_FOUND` for unknown run.
7. **admin-sources-health** — `GET /v1/admin/sources/health` returns the right shape; `isStale` is true for a source whose last run is > 7 days old and that is `isActive`.

### 5.9 Explicit non-goals (API)

- No `DELETE` endpoints. Disabling is `PATCH isActive: false`. (See §13 for "deferred" list.)
- No `POST /:id/sync/:runId/retry` endpoint. Failed runs are re-run by triggering a new `POST /:id/sync` (the source's last run is irrelevant; idempotency is in the connector / DB).
- No SSE / WebSocket live progress. The UI polls `GET /:id/sync-runs/:runId` every 2 seconds while status is `running` (handled by `useSourceRun` hook in §6).
- No bulk operations. One source per request.
- No filtering by `authority` or `jurisdiction` in this phase (the catalog is small enough that the UI can render a list and the user can scroll).

### 5.10 API error code reference

All errors follow the project standard `{ error: { code, message, details?, requestId } }`. The `code` values used by the admin routes are:

| HTTP | `code` | When | UI behavior |
|---|---|---|---|
| 400 | `ZOD_ERROR` | Body or query failed Zod validation. `details` carries the Zod issues. | Form shows inline errors; toast with "Form hatalı" |
| 400 | `CONNECTOR_NOT_FOUND` | `POST /v1/admin/sources` with a `code` not in `ConnectorRegistry`. | Toast: "Bu kod için bir bağlayıcı bulunamadı." |
| 400 | `EMPTY_PATCH` | `PATCH /v1/admin/sources/:id` with no fields. | Toast: "En az bir alan güncellenmelidir." |
| 400 | `UPLOAD_PAYLOAD_INVALID` | Upload's `meta` JSON is missing or malformed. | Toast with Zod error details |
| 400 | `UPLOAD_FILE_MISSING` | Upload with no `file` field in the multipart body. | Toast: "Dosya seçilmedi." |
| 400 | `UPLOAD_FILE_TOO_LARGE` | File exceeds the 50 MB cap. | Toast: "Dosya 50 MB'dan büyük olamaz." |
| 403 | `FORBIDDEN` | Any admin route with a non-admin JWT. | Redirect to `/pano` with flash |
| 404 | `SOURCE_NOT_FOUND` | Any `/v1/admin/sources/:id/...` route with an unknown id. | Toast: "Kaynak bulunamadı." |
| 404 | `RUN_NOT_FOUND` | `/v1/admin/sources/:id/sync-runs/:runId` with an unknown runId. | Toast: "Koşu bulunamadı." |
| 409 | `DUPLICATE_CODE` | `POST /v1/admin/sources` with a `code` that already exists. | Toast: "Bu kod zaten kullanılıyor." |
| 503 | `QUEUE_UNAVAILABLE` | Sync / reindex / upload when the API can't reach Redis. | Toast: "Senkron kuyruğuna erişilemiyor." |
| 500 | `UNEXPECTED` | Uncaught server error. | Toast: "Beklenmeyen bir hata oluştu." + `requestId` for support |

The `requestId` is generated by the existing `registerRequestId` middleware and is the join key for the audit log. The error handler attaches it to the response automatically.

### 5.11 API pagination contract

Two endpoints paginate with cursor-based pagination: `GET /v1/admin/sources/:id/sync-runs` and `GET /v1/admin/sources/:id/documents`. The contract is identical:

- `limit` query param: `1..100`, default `20`.
- `before` query param: ISO datetime cursor. The first page omits `before`.
- Response: `{ items: [...], nextCursor: string | null }`. `nextCursor` is the `startedAt` / `updatedAt` of the last item in the page; if `null`, there are no more pages.

The UI's "Daha fazla" button calls the same hook with `{ before: nextCursor }` and appends to the existing list. The hook merges pages via `useInfiniteQuery` (TanStack Query's built-in support).

For the list endpoint (`GET /v1/admin/sources`), pagination is **not** added in this phase because the catalog is expected to be ≤ 100 rows. If the catalog grows past 100, the endpoint gains the same cursor contract; the follow-up is §13.

### 5.12 API rate limiting

The admin endpoints are not rate-limited in this phase. They are admin-only, the admin role is rare, and the abuse surface is small. The follow-up is to add a `admin:write` rate-limit bucket (e.g., 60 sync triggers per admin per hour) once the per-admin usage pattern is understood.

Read endpoints (list, get, runs, health, documents) are also not rate-limited. They are admin-only and the load is negligible.

### 5.13 API CORS / cookie handling

The admin routes are not exposed to the browser cross-origin. The web client at `apps/web` is served from the same parent domain as the API; the existing CORS config in `apps/api/src/server.ts` covers it. No new CORS configuration is needed.

The admin routes use the same JWT-cookie auth as the rest of the API. The `requireAuth` middleware reads the cookie and populates `req.user`. The `requireAdmin` middleware checks `req.user.role === 'admin'`. No header-based auth is required.

### 5.14 API logging

Every admin route call is logged by the existing `audit.ts` middleware. The log entry includes:

- `requestId` (from `registerRequestId`)
- `userId` (from `req.user.id`)
- `method` + `path`
- `statusCode`
- `durationMs`
- For mutating endpoints: `body` (truncated to 1 KB) and `params`

No additional logging is added by this phase. The audit log is the single source of truth for "who did what when" in the admin panel.

### 5.15 Phase Sequencing (Rollout)

The implementation will be sliced into **5 phases**, mirroring the project's pattern of small, atomic PRs (matches the precedent-analyst spec's `Phase A`–`Phase E` pattern).

1. **Phase A — Data layer.** Drizzle migration, `SyncRunRepository`, repository tests. Includes the `is_official` column add and the `User.role` migration.
2. **Phase B — Connector wiring.** `ConnectorRegistry` builder, container additions, the 11 routes' read paths (list, get, patch, runs list, run detail, health, documents). No write paths yet — no sync, no reindex, no upload.
3. **Phase C — Worker pipeline.** `handleSourceSync`, `persistDocument`, worker tests, `sourceSync` worker registration. No API enqueue path yet — the worker is exercised by a small dev script.
4. **Phase D — API write paths.** `POST /sync`, `POST /reindex`, `POST /upload`, the queue enqueue, the upload file persistence. Plus the `requireAdmin` middleware. The 6 API tests from §5.8 land here.
5. **Phase E — Web UI.** Page replacement, 8 components, 5 hooks, MSW handlers, 7 UI tests, the E2E. The page set is fully exercised in the browser; the API is unchanged from Phase D.

Each phase ends with: typecheck, lint, all tests, build, and a commit. Phases A–D are backend; Phase E is web. A reviewer agent runs after each phase.

The order matters: Phase A's migration is the schema ground truth for everything that follows. Phase B's read paths give the web side something to render in dev. Phase C's worker can be tested in isolation before the API enqueues real jobs. Phase D connects the API to the worker. Phase E wraps it all in the UI.

If any phase's tests fail, the implementer stops and fixes before moving on. There is no "we'll fix it in Phase E" — the work is sliced so each phase is independently shippable.

### 5.16 Acceptance criteria checklist

Before the implementer reports `READY` for the full MVP, every box below must be checked. This is the literal definition-of-done for the vertical MVP, in addition to the validation gate in §9.

```text
[ ] Migration 0002 applies cleanly on a fresh DB and on a DB with the prior migrations.
[ ] Migration 0002 is idempotent (running it twice does not error).
[ ] `legal_source_sync_runs` table exists with all 3 indexes.
[ ] `legal_sources.is_official` column exists with default `true`.
[ ] `users.role` column exists (or is updated) and the seed creates `admin@hukukos.local`.
[ ] Seed script refuses to run in production.
[ ] `ConnectorRegistry` is built at API startup and at worker startup with at least
    `LocalFixtureConnector` and `ManualUploadConnector` registered.
[ ] All 8 Turkey placeholder configs are registered in the registry.
[ ] `sourceSync` BullMQ queue is registered at worker startup.
[ ] Worker handles a happy-path sync end-to-end and persists documents + chunks.
[ ] Worker handles a connector error and marks the run `partial` or `failed`.
[ ] Worker handles a reindex and replaces chunks.
[ ] Worker handles an upload via `manual_upload` connector.
[ ] All 11 admin API routes return the documented shapes.
[ ] All 11 admin API routes return 403 for a non-admin JWT.
[ ] All 11 admin API routes are exercised by at least one test each.
[ ] `LegalSourcesPage` renders all 5 states (empty / loading / error / success / skeleton).
[ ] `SourceDetailPage` renders all 5 states.
[ ] `source-table` renders all 5 states.
[ ] `source-sync-timeline` renders all 5 states.
[ ] `source-health-badge` renders all 4 states.
[ ] `source-freshness-panel` renders all 5 states.
[ ] `add-source-modal` validates with Zod, submits, closes, traps focus, Esc closes.
[ ] `manual-upload-form` validates with Zod, submits, shows errors inline.
[ ] MSW handlers cover all 11 routes; run-progress simulation completes in ~4s.
[ ] `useSourceRun` polls every 2s while pending/running; stops polling on terminal.
[ ] All action buttons have Turkish `aria-label`s.
[ ] All forms have `aria-invalid` + `aria-describedby` for errors.
[ ] The full E2E test (kaynak-yonetimi-e2e) passes.
[ ] The validation gate (§9) exits 0.
[ ] No new TS errors, no new lint warnings.
[ ] ≥ 30 new tests across packages.
[ ] 3 runbooks exist and are linked from the index.
[ ] The audit log captures every admin route call.
```

## 6. UI Surface

The page set is mounted under `apps/web/src/app/(app)/kaynak-yonetimi/`. The existing minimal read-only page and `legal-sources-table.tsx` are **replaced** — not extended. The new structure follows the `(app)` group's conventions: a server component at the page level (for the layout shell), client components for the interactive parts.

### 6.1 Route structure

```
apps/web/src/app/(app)/kaynak-yonetimi/
├── page.tsx                              [REPLACE] LegalSourcesPage
├── [sourceId]/
│   └── page.tsx                          [NEW]     SourceDetailPage
└── _components/                          [NEW]
    ├── source-table.tsx
    ├── source-sync-timeline.tsx
    ├── source-health-badge.tsx
    ├── source-freshness-panel.tsx
    ├── add-source-modal.tsx
    └── manual-upload-form.tsx
```

The `_components` directory uses the underscore-prefix convention already in the repo for route-local components that should not be exposed as routes.

### 6.2 Component table (1:1 to user spec)

| User spec name | File | What it renders | State it owns |
|---|---|---|---|
| `LegalSourcesPage` | `kaynak-yonetimi/page.tsx` | Header + freshness card strip + sources table + "Yeni Kaynak Ekle" button. | `useAdminSources` list, `useSourceHealth` aggregate, modal open/close |
| `SourceDetailPage` | `kaynak-yonetimi/[sourceId]/page.tsx` | Source info card + 6-row sync timeline + history list. | `useAdminSource(id)`, `useSourceRuns(id)` |
| `source-table` | `_components/source-table.tsx` | Sortable table: code, name, type, official toggle, last-run badge, actions menu (Sync / Reindex / Enable-Disable / Upload). | receives rows + handlers as props |
| `source-sync-timeline` | `_components/source-sync-timeline.tsx` | 6-row vertical timeline of `SyncPhase`s, each row has status icon, startedAt, finishedAt, docCount, error tooltip. | receives `steps: SyncPhaseStep[]` as prop |
| `source-health-badge` | `_components/source-health-badge.tsx` | Pill: "Sağlıklı" (green) / "Taze Değil" (yellow) / "Hatalı" (red) / "Bilinmiyor" (gray) with tooltip of `ageHours`. | receives `SourceHealth` row as prop |
| `source-freshness-panel` | `_components/source-freshness-panel.tsx` | Strip of 4 KPI cards: total sources / stale count / failing count / last sync across all sources. | receives `SourceHealth[]` as prop |
| `add-source-modal` | `_components/add-source-modal.tsx` | Modal: code, name, sourceType select, isOfficial checkbox, description. Submit calls `useAdminSources().create`. | form state + zod validation |
| `manual-upload-form` | `_components/manual-upload-form.tsx` | File input + meta JSON field. Submit calls `useSourceUpload(sourceId)`. | file + form state |

### 6.3 ASCII mock: `LegalSourcesPage`

```
+---------------------------------------------------------------+
| Kaynak Yönetimi                                                |
| [Taze: 6]  [Taze Değil: 1]  [Hatalı: 0]  [Son Senkron: 2dk]   |
|                                              [+ Yeni Kaynak]   |
+---------------------------------------------------------------+
| Kod       | Ad              | Tür      | Resmi | Durum  |  ⋯  |
|-----------|-----------------|----------|-------|--------|-----|
| tr-yargitay| Yargıtay Karar. | fixture  | [✓]  | Sağl.  | Sync|
| tr-mevzuat| Mevzuat.gov.tr  | placeh.  | [✓]  | Taze D.| Sync|
| manual-1  | Manuel Arşiv     | upload   | [ ]  | Sağl.  | Sync|
| ...                                                              |
+---------------------------------------------------------------+
```

The "Durum" column is the `source-health-badge`. The `⋯` actions menu opens a popover with: Senkronla, Yeniden İndeksle, Manuel Yükle, Etkinleştir / Devre Dışı Bırak, Detayı Aç.

### 6.4 ASCII mock: `SourceDetailPage`

```
+---------------------------------------------------------------+
| ←  Yargıtay Kararları (tr-yargitay)        [Senkronla] [...]   |
+---------------------------------------------------------------+
| Tür: local_fixture   Resmi: ✓   Yetki: Yargıtay                |
| URL: https://...        Toplam Belge: 1.243                     |
+---------------------------------------------------------------+
| Senkron Zaman Çizelgesi — Son Koşu (2dk önce)                  |
|   ● discover      0.1s   12 dok.   ✓                            |
|   ● fetch         0.4s   12 dok.   ✓                            |
|   ● normalize     0.2s   12 dok.   ✓                            |
|   ● chunk         0.1s   12 dok.   ✓                            |
|   ● index         0.3s   12 dok.   ✓                            |
|   ● validate      0.1s   12 dok.   ✓                            |
+---------------------------------------------------------------+
| Geçmiş Koşular                                                |
|   #4821  2026-06-08 14:02  succeeded  12/12  changed: 1         |
|   #4820  2026-06-08 13:30  succeeded  12/12  changed: 0         |
|   #4819  2026-06-08 12:55  failed     —     error: TIMEOUT       |
+---------------------------------------------------------------+
```

The history list is paginated (default 20, with a "Daha fazla" button at the bottom that loads the next page using the `before` cursor).

### 6.5 Hooks

All new hooks live in `apps/web/src/lib/hooks/`. They use TanStack Query (already in the project) and consume the mirrored Zod schemas from `apps/web/src/lib/api/schemas/admin-sources.ts`. Every hook follows the project's existing pattern: typed input → typed output → invalidation on success.

- **`use-admin-sources.ts`** — exports `useAdminSources(query?)` (list), `useAdminSource(id)` (detail), `useCreateSource()`, `usePatchSource(id)`. The list query key is `['admin','sources', query]`. The detail query key is `['admin','sources', id]`. `useCreateSource` invalidates `['admin','sources']` on success. `usePatchSource` invalidates both the list and the detail for the patched id.

- **`use-source-sync.ts`** — exports `useTriggerSync(sourceId)` and `useTriggerReindex(sourceId)` mutations. Both accept `void` and return `runId`. On success, the source detail and runs list are invalidated and the page navigates to the run detail view (`router.push(/kaynak-yonetimi/${sourceId}/runs/${runId})`).

- **`use-source-runs.ts`** — exports `useSourceRuns(sourceId, query?)` (list) and `useSourceRun(sourceId, runId)`. `useSourceRun` enables a `refetchInterval: 2000` while `status === 'pending' || status === 'running'` and disables it otherwise. The 2-second cadence is the polling contract. The hook returns `{ data, isPolling, stop }` so the UI can show a "Yenilemeyi Durdur" button if a run is taking too long.

- **`use-source-upload.ts`** — exports `useSourceUpload(sourceId)` mutation. Accepts `{ file: File, meta: UploadMetaBody }`, posts multipart (using the project's existing `apiClient.upload` helper), returns `runId`. On success, navigates to the run detail view.

- **`use-source-health.ts`** — exports `useSourceHealth()` query. `staleTime: 60_000` (60 seconds). Powers the freshness card strip on the index page. The query key is `['admin','sources','health']` and is invalidated on any successful sync trigger.

### 6.6 MSW handlers

`apps/web/src/mocks/handlers/admin-sources.ts` covers all 11 admin routes. The run-progress simulation is the most interesting one: when a `POST /sync`, `POST /reindex`, or `POST /upload` is intercepted, the handler:

1. Returns `202` with a generated `runId` (uuid) and `status: 'pending'`.
2. Schedules a series of `setTimeout`s that mutate the in-memory run row: `pending → running` at 200 ms, then advances the `steps[]` array as each phase ends (discover at 300 ms, fetch at 500 ms, normalize at 700 ms, chunk at 900 ms, index at 1100 ms, validate at 1300 ms), and finally `running → succeeded` (or `partial` if simulated failures) at roughly 4 seconds total. This matches the existing scripted agent-run pattern already in the repo (see precedent-analyst's MSW handlers).

This makes the UI testable end-to-end without a real BullMQ + worker. The MSW simulation is gated by an env var (`MSW_RUN_SIMULATION=1`) so it does not run in production builds.

The other endpoints (list, get, patch, health, documents, runs list, run detail) are straightforward passthrough handlers backed by an in-memory fixture store.

### 6.7 UI tests (minimum 7)

1. **`source-table.test.tsx`** — renders rows, opens the action menu, fires callbacks. Asserts the "Senkronla" action is disabled when `connectorMissing` is true.
2. **`source-sync-timeline.test.tsx`** — renders 6 rows, marks a `running` phase with `aria-live='polite'`, renders the error tooltip on `failed`. Asserts the order of phases is `discover → fetch → normalize → chunk → index → validate`.
3. **`source-health-badge.test.tsx`** — renders all 4 states with correct Turkish text and `role='status'`. Asserts the `aria-label` matches the state.
4. **`manual-upload-form.test.tsx`** — accepts a file, validates required meta, calls the upload mutation. Asserts that submitting without a file shows an inline error.
5. **`add-source-modal.test.tsx`** — opens, validates with zod (e.g., bad `code` format), submits, closes, focus trap, Esc closes.
6. **`admin-sources-hooks.test.tsx`** — every hook's success / error paths using MSW. Asserts that the polling hook stops polling when the run reaches a terminal state.
7. **`kaynak-yonetimi-e2e.test.tsx`** — full flow: list page → click "Yeni Kaynak" → create source → click "Senkronla" → poll run detail → see `succeeded` → back to list with updated badge.

### 6.8 Accessibility commitments

- Every action button gets an explicit Turkish `aria-label`: `aria-label="Senkronla"`, `aria-label="Yeniden İndeksle"`, `aria-label="Manuel Yükle"`, `aria-label="Etkinleştir"`, `aria-label="Devre Dışı Bırak"`, `aria-label="Detayı Aç"`.
- `add-source-modal` and `manual-upload-form` use a focus trap; `Esc` closes the modal. The trap uses the project's existing `useFocusTrap` hook.
- `source-sync-timeline` has `aria-live='polite'` on the currently-`running` phase so screen readers announce progress.
- `source-health-badge` has `role='status'` and `aria-label="Sağlıklı"` / `aria-label="Taze Değil"` / `aria-label="Hatalı"` / `aria-label="Bilinmiyor"`.
- All forms use `aria-invalid` + `aria-describedby` to associate field-level errors (matches the existing Task 15 pattern in `DECISIONS.md`).
- Keyboard navigation works for all primary paths: tab through the table rows, enter to open the action menu, arrow keys inside the menu, enter to trigger the action.
- Color contrast: the health badge colors (green / yellow / red / gray) are paired with text labels and icons, never color alone. Color choices are checked against WCAG AA.

### 6.9 Per-component state matrix

Every interactive component defines all 5 standard states (empty / loading / error / success / skeleton), matching the project's existing pattern (`IntakeComposer`, `DraftEditor`, `PrecedentSearchPanel`). The table below is the contract — a PR that ships a component without all 5 states is rejected in review.

| Component | empty | loading | error | success | skeleton |
|---|---|---|---|---|---|
| `LegalSourcesPage` | "Henüz kaynak eklenmedi" + "Yeni Kaynak" CTA | Spinner over the table area | Toast + retry button | Renders the table | Skeleton rows (5 placeholders) |
| `SourceDetailPage` | "Bu kaynak silinmiş" + back link | Top-level spinner | Toast + retry | Renders the card + timeline + history | Card skeleton + timeline skeleton |
| `source-table` | "Filtreye uyan kaynak yok" (when filters active); "Henüz kaynak eklenmedi" (when no rows) | Skeleton rows (5) | Inline error banner above the table | Renders rows | n/a |
| `source-sync-timeline` | "Bu koşu için adım kaydı yok" | Spinner per row | Per-row error icon + tooltip | All 6 rows with check marks | Skeleton per row |
| `source-health-badge` | Renders "Bilinmiyor" | n/a (synchronous prop) | n/a | Renders the state pill | n/a |
| `source-freshness-panel` | Renders zeros in all 4 KPI cards | Skeleton placeholders | Inline error banner | Renders the 4 cards | n/a |
| `add-source-modal` | n/a (modal is always actionable) | Submit button shows spinner | Toast + form fields highlighted | Modal closes, list refreshes | n/a |
| `manual-upload-form` | n/a (form is always actionable) | Submit button shows spinner | Toast with the server's error message | Modal closes, navigates to run detail | n/a |

### 6.10 Page-level loading and error

Each page (the two `page.tsx` files) is a thin wrapper that:

1. Reads the URL params (e.g., `sourceId`).
2. Calls the relevant query hook.
3. Renders the appropriate state based on the query result.

The wrapper itself does not hold significant state; the child components own their own state. The page-level error boundary (already in the `(app)` layout) catches uncaught errors and shows a generic error page with a "Geri dön" button.

### 6.11 Empty / first-run experience

When the catalog is empty (no rows in `legal_sources`), the index page shows a friendly empty state:

```
+---------------------------------------------------------------+
| Kaynak Yönetimi                                                |
| [Taze: 0]  [Taze Değil: 0]  [Hatalı: 0]  [Son Senkron: —]     |
|                                              [+ Yeni Kaynak]   |
+---------------------------------------------------------------+
|                                                               |
|  Henüz hiçbir kaynak eklenmedi.                                |
|  Başlamak için "Yeni Kaynak" düğmesine tıklayın               |
|  veya seed script'ini çalıştırın.                              |
|                                                               |
+---------------------------------------------------------------+
```

The "seed script" hint is shown only in dev (`NODE_ENV !== 'production'`). The empty state is a full-page message, not a table with zero rows.

### 6.12 Form validation details

**`add-source-modal` validation** (Zod, mirroring the API schema):

- `code`: required, regex `^[a-z0-9][a-z0-9-]{1,63}$`, must be unique (validated by the server).
- `name`: required, max 200 chars.
- `sourceType`: required, one of the 7 `ConnectorType` values.
- `authority`: optional, max 200 chars.
- `canonicalUrl`: optional, valid URL.
- `description`: optional, max 2000 chars.
- `isOfficial`: optional boolean, defaults to `true`.

On submission, the form calls `useCreateSource()`. If the server returns `400 CONNECTOR_NOT_FOUND` or `409 DUPLICATE_CODE`, the form shows the server's error message inline and does not close.

**`manual-upload-form` validation**:

- `file`: required, must be a `File` instance, size ≤ 50 MB.
- `meta.filename`: required, max 255 chars.
- `meta.contentType`: required, must look like a MIME type (e.g., `application/pdf`).
- `meta.discovery`: required, must be a valid `SourceDocumentDiscovery` JSON (validated by a client-side Zod schema that mirrors the worker's check).

On submission, the form calls `useSourceUpload()`. If the server returns `400 UPLOAD_PAYLOAD_INVALID` or `400 UPLOAD_FILE_TOO_LARGE`, the form shows the server's error message inline.

### 6.13 Responsive behavior

The page set is responsive but admin-only. The breakpoints follow the project's standard:

- ≥ 1024 px: two-column layout for the detail page (info card on the left, timeline on the right).
- 640–1023 px: single column, info card stacks above the timeline.
- < 640 px: single column, table becomes a stacked card list (each row is a card with the key fields).

The freshness card strip on the index page is a 4-column grid on ≥ 1024 px, 2-column on 640–1023 px, and a single column on < 640 px.

The modals (`add-source-modal`) are always full-screen on < 640 px and centered on larger viewports.

### 6.14 Internationalization (Turkish only)

The admin UI is Turkish-only, matching the rest of the HukukOS workspace. All strings are hard-coded Turkish in the component files; no i18n infrastructure is added in this phase. The runbook at §10.2 documents the Turkish strings in use so a future i18n effort has a starting point.

Turkish strings in use (exhaustive list for the implementer):

- "Kaynak Yönetimi" (page header)
- "Yeni Kaynak" (add source button)
- "Senkronla" (sync action)
- "Yeniden İndeksle" (reindex action)
- "Manuel Yükle" (manual upload action)
- "Etkinleştir" (enable action)
- "Devre Dışı Bırak" (disable action)
- "Detayı Aç" (open detail action)
- "Sağlıklı" (healthy badge)
- "Taze Değil" (stale badge)
- "Hatalı" (error badge)
- "Bilinmiyor" (unknown badge)
- "Taze", "Taze Değil", "Hatalı", "Son Senkron" (KPI card labels)
- "Senkron Zaman Çizelgesi" (timeline header)
- "Geçmiş Koşular" (history header)
- "Daha fazla" (load more)
- "Henüz kaynak eklenmedi" (empty state)
- "Form hatalı" (form error toast)
- "Bu kod için bir bağlayıcı bulunamadı." (connector not found)
- "Bu kod zaten kullanılıyor." (duplicate code)
- "Bu sayfaya erişim yetkiniz yok." (redirect flash)
- "Dosya seçilmedi." (file missing)
- "Dosya 50 MB'dan büyük olamaz." (file too large)
- "Senkron kuyruğuna erişilemiyor." (queue unavailable)
- "Beklenmeyen bir hata oluştu." (unexpected error)
- "En az bir alan güncellenmelidir." (empty patch)
- "Yenilemeyi Durdur" (stop polling)
- "Bu koşu için adım kaydı yok" (empty timeline)

## 7. Auth and RBAC

### 7.1 Middleware

New `requireAdmin` middleware in `apps/api/src/middleware/auth.ts` — exactly 10 lines, additive on top of the existing `requireAuth`. Returns `403 { code: 'FORBIDDEN', message: 'admin role required' }` for non-admins. See §5.3 for the full code block.

### 7.2 User role enum

The `User` model gains `role: 'admin' | 'lawyer' | 'citizen'`. The project already has `lawyer` and `citizen`; this adds `admin` as a third value. Existing users default to their existing role; the migration sets all current users to `lawyer` for safety (no user is implicitly an admin). The migration is additive — see §3.6 step 1-2.

The `User.role` type lives in `packages/auth/src/types.ts` (or wherever the project keeps the canonical user type). If the type is currently a string union without `'admin'`, it gains the new value.

### 7.3 Dev seed

`packages/database/scripts/seed.ts` creates:

- `admin@hukukos.local` with password `admin` and `role: 'admin'`.
- The existing seed users (if any) are preserved.

The script refuses to run when `NODE_ENV === 'production'`:

```ts
if (process.env.NODE_ENV === 'production') {
  console.error('seed.ts: refusing to run in production');
  process.exit(1);
}
```

The check is at the top of the file, before any DB connection. This is a hard gate — the dev admin user is never created in production.

### 7.4 UI redirect

`apps/web/src/app/(app)/kaynak-yonetimi/page.tsx` calls `useMode().role` on mount. If not `admin`, the page redirects to `/pano` and shows a flash toast: "Bu sayfaya erişim yetkiniz yok." (matches the existing non-admin guard pattern used by the matter workspace). The same guard is repeated in the `[sourceId]/page.tsx` for the detail page. The `useMode()` hook is the project's existing role hook (it reads from the auth context).

### 7.5 Audit log

The existing `apps/api/src/middleware/audit.ts` auto-logs every request, so every admin route call is captured. No new audit code is needed. The audit log entries include the `req.user.id` (which is the admin user's id for admin calls) and the `req.route` (which is the admin path), so the operator can grep the audit log for "who triggered which sync" later.

## 8. Testing Strategy

### 8.1 Layer-by-layer plan

| Layer | Tool | Target / count | Discipline |
|---|---|---|---|
| Worker | vitest + real DB + fake BullMQ | ~6 tests (see §4.7) | TDD strict — write the failing test first |
| API | vitest + fastify inject + MSW | ~12 tests (see §5.8) | TDD strict for route handlers |
| Web | vitest + RTL + MSW | ~10 tests (see §6.7) | test-after for layout components, TDD for hooks + forms + MSW progression |
| Database | vitest + test DB | ~4 tests on `SyncRunRepository` (markRunning, endPhase, markSucceeded per status branch, recordDocError) | TDD strict |
| Integration | vitest + real BullMQ + real worker | 1 E2E: API → enqueue → worker handler → DB assertions, gated by env var `INTEGRATION=1` | TDD strict |

**Total target:** ≥ 30 new tests across the five layers. Combined with the existing baselines, the merged suite must pass.

### 8.2 Idempotency check

The worker test list explicitly includes a re-index test (§4.7 item 3) and an idempotent re-run test (§4.7 item 5). These two are the only required idempotency checks for the MVP. Broader chaos tests (random process kills mid-run, partial chunk writes, etc.) are deferred to §13.

### 8.3 Test fixtures

- A `local_fixture` config with 12 small documents. Reused by the worker happy-path, re-index, and idempotent re-run tests.
- A mock connector that returns `Result.err` on demand. Used by the connector-error path test.
- A `manual_upload` config that reads from a tmpdir. Used by the upload-path test.
- A test user with `role: 'admin'` and a test user with `role: 'lawyer'`. Used by the auth tests.

## 9. Validation Gate (Definition of Done)

Every box must be green before the implementer reports `READY`:

```bash
pnpm --filter @hukukos/database typecheck && pnpm --filter @hukukos/database test
pnpm --filter @hukukos/legal-sources typecheck && pnpm --filter @hukukos/legal-sources test
pnpm --filter @hukukos/api typecheck && pnpm --filter @hukukos/api test && pnpm --filter @hukukos/api lint
pnpm --filter @hukukos/worker typecheck && pnpm --filter @hukukos/worker test && pnpm --filter @hukukos/worker lint
pnpm --filter @hukukos/web typecheck && pnpm --filter @hukukos/web test && pnpm --filter @hukukos/web lint
pnpm build
```

**Targets:**

- All commands exit `0`.
- ≥ 30 new tests across packages.
- Zero new TypeScript errors anywhere.
- No new lint warnings (existing warnings stay; new ones are introduced at zero).

The `writing-plans` skill must enumerate these commands in the implementation plan and call them out as the literal definition-of-done. The implementer runs the full gate after each phase (A–E in §11) and reports the result before moving on.

## 10. Runbooks

Three new runbooks are added to `docs/runbooks/`. They are user-facing reference material, not tests. Each is a single Markdown file ≤ 150 lines, written for the named audience with a worked example where useful.

### 10.1 `docs/runbooks/add-new-legal-source.md`

**Audience:** engineers. **Goal:** add a new legal source end-to-end.

Steps:
1. Pick a `ConnectorType` (the 7-value enum in `packages/legal-sources/src/connectors/connector.ts`). If none of the existing types fit, write a new connector class extending `BaseConnector`.
2. Write a config entry in `packages/legal-sources/src/connectors/configs/<jurisdiction>/<slug>.ts` (or in the existing `turkey/index.ts` for TR sources). The config follows the `SourceInfo` shape already in the repo.
3. If the connector needs custom behavior (not in the existing 7), implement a class extending `BaseConnector` in `packages/legal-sources/src/connectors/impl/`. The new class is registered in `ConnectorRegistry` from `apps/api/src/container.ts` builder.
4. Run `pnpm --filter @hukukos/database migrate` to insert the catalog row.
5. Smoke test via the UI: open `/kaynak-yonetimi`, click "Yeni Kaynak", select the new code, click "Senkronla", confirm the run ends `succeeded`.

**Worked example:** adding a new KVKK guideline. Walks through creating `packages/legal-sources/src/connectors/configs/turkey/kvkk-guidelines.ts` with `connectorType: 'static_html'`, a `canonicalUrl`, and `acknowledged: true` for dev. Shows the exact code snippet, the migration command, and the UI screenshot of the smoke test.

### 10.2 `docs/runbooks/source-update-process.md`

**Audience:** operators / admins. **Goal:** interpret the admin UI and act on it.

- **How to read the freshness panel** (4 KPI cards on the index page). What each card means and what thresholds trigger attention.
- **Sync vs. reindex.** Sync = run the connector end-to-end (discover + ingest). Reindex = same as sync but with the chunking strategy forced to re-run; use this after embedding model changes, validation rule changes, or chunking strategy changes.
- **How to interpret a `partial` run.** Some docs ingested, some failed. Open the run detail, look at the steps error column, decide whether to (a) re-trigger sync, (b) disable the source, or (c) accept the partial result.
- **How to disable a misbehaving source.** PATCH `isActive: false` from the source detail page. The source stops being a sync target; existing documents stay queryable. To re-enable, PATCH `isActive: true`.
- **How to upload a manual document.** Open the source detail page, click "Manuel Yükle", select a file (PDF or HTML, ≤ 50 MB), fill the meta JSON (filename, contentType, discovery payload), submit. The run appears in the history list within seconds.
- **Common error codes and what to do.** `CONNECTOR_NOT_FOUND` → the source's code is not in the registry, file an issue. `TOS_NOT_ACKNOWLEDGED` → the source's terms haven't been acknowledged by the operator; see the add-new-legal-source runbook. `UPLOAD_PAYLOAD_INVALID` → the meta JSON is malformed; check the schema. `QUEUE_UNAVAILABLE` → the API can't reach Redis; check the connection.

### 10.3 `docs/runbooks/reindexing.md`

**Audience:** operators / admins. **Goal:** understand and operate reindex.

- **When to reindex:** chunking strategy change, embedding model change, validation rules tightened, schema-level fixes.
- **What happens to chunks:** for each document in the source, existing `legal_source_chunks` rows are deleted and new ones are inserted. The `checksum` on the document row is updated. The `legal_source_documents` row itself is preserved (id stays the same, foreign keys are not broken).
- **How long it takes:** a reindex takes roughly the same time as a sync, since the same `BaseConnector.ingest()` path runs. For a source with N documents, expect O(N × chunking time). A 1,000-document source typically reindexes in 1–5 minutes on a single worker.
- **How to roll back:** the chunking strategy change can be reversed by re-uploading the prior file via the manual upload form. The connector then re-ingests, deletes the new chunks, and re-inserts the old-style chunks. (This is a side-effect of the existing `persistDocument` flow; no special rollback code.)
- **Failure modes:** a reindex that ends `partial` leaves the source in a mixed state — some documents have new chunks, some have old. The next sync run will normalize this because `persistDocument` always replaces chunks on checksum change.
- **Concurrency:** reindex jobs run alongside sync jobs (worker `concurrency: 2`). They do not block each other, but they do compete for the same DB connection pool. If a reindex and a sync run at the same time, the slower one waits.

## 11. Files Changed (Estimate)

The numbers below are estimates for the implementer's planning. They assume a clean workspace with the existing baselines (Precedent Analyst not yet started).

| Layer | New | Modified | Notes |
|---|---|---|---|
| `packages/database` | 4 | 2 | `schema.ts` (+1 table, +1 col), `repositories/sync-run.ts`, migration `0002_legal_source_sync_runs.sql`, seed script update. |
| `packages/legal-sources` | 0 | 0 | No changes — the connector layer is reused as-is. |
| `apps/worker` | 3 | 2 | `processors/source-sync.ts`, `repositories/sync-run.ts`, `index.ts` wiring; `queue.ts` and `index.ts` modifications. |
| `apps/api` | 7 | 3 | `routes/admin/sources/*.ts` (5 files), `schemas/admin-sources.ts`, `middleware/auth.ts` (additive), `container.ts` wiring, `routes/index.ts` mounting. |
| `apps/web` | 18 | 3 | 8 component files under `kaynak-yonetimi/_components/`, 2 page files, 5 hook files, 1 MSW handler file, 1 schema mirror file, 1 E2E test; modifications to `nav.tsx`, `app/layout.tsx`, and the existing `kaynak-yonetimi/page.tsx` (replaced). |
| `docs/` | 3 | 0 | 3 new runbooks under `docs/runbooks/`. |
| Tests | 5 | 0 | 5 test files spread across packages. |
| **Total** | **~37** | **~7** | |

### 11.1 Detailed file inventory

For the implementer's planning, here is the per-file breakdown:

**`packages/database`**
- `src/schema.ts` — add `legalSourceSyncRuns` table; add `is_official` column to `legalSources`.
- `src/repositories/sync-run.ts` — new repository class with the methods listed in §4.4.
- `migrations/0002_legal_source_sync_runs.sql` — the DDL + backfill.
- `scripts/seed.ts` — add `admin@hukukos.local`; add the production guard.
- `src/repositories/sync-run.test.ts` — new repository tests (4 tests).

**`apps/worker`**
- `src/processors/source-sync.ts` — the handler from §4.2.
- `src/persistence/persist-document.ts` — the `persistDocument` function from §4.5.
- `src/processors/source-sync.test.ts` — the 4–5 worker tests from §4.7.
- `src/queue.ts` — add `QUEUE_NAMES.sourceSync` and `SourceSyncJob` type.
- `src/index.ts` — register the new worker.

**`apps/api`**
- `src/routes/admin/sources/index.ts` — `registerAdminSourceRoutes` exporting all 11 endpoints.
- `src/routes/admin/sources/list.ts` — `GET /v1/admin/sources`.
- `src/routes/admin/sources/create.ts` — `POST /v1/admin/sources`.
- `src/routes/admin/sources/detail.ts` — `GET` and `PATCH` `/v1/admin/sources/:id`.
- `src/routes/admin/sources/sync.ts` — `POST /v1/admin/sources/:id/sync`, `/reindex`, `/upload`.
- `src/routes/admin/sources/runs.ts` — `GET` runs list, run detail, health, documents.
- `src/schemas/admin-sources.ts` — the 5 Zod schemas.
- `src/middleware/auth.ts` — add `requireAdmin`.
- `src/container.ts` — wire `ConnectorRegistry`, `sourceQueue`, `syncRunRepo`.
- `src/routes/admin/sources/admin-sources.test.ts` — the 6–7 API tests.
- `src/routes/index.ts` — mount the admin routes under `/v1/admin`.

**`apps/web`**
- `src/app/(app)/kaynak-yonetimi/page.tsx` — replace with `LegalSourcesPage`.
- `src/app/(app)/kaynak-yonetimi/[sourceId]/page.tsx` — new `SourceDetailPage`.
- `src/app/(app)/kaynak-yonetimi/_components/source-table.tsx`.
- `src/app/(app)/kaynak-yonetimi/_components/source-sync-timeline.tsx`.
- `src/app/(app)/kaynak-yonetimi/_components/source-health-badge.tsx`.
- `src/app/(app)/kaynak-yonetimi/_components/source-freshness-panel.tsx`.
- `src/app/(app)/kaynak-yonetimi/_components/add-source-modal.tsx`.
- `src/app/(app)/kaynak-yonetimi/_components/manual-upload-form.tsx`.
- `src/lib/hooks/use-admin-sources.ts`.
- `src/lib/hooks/use-source-sync.ts`.
- `src/lib/hooks/use-source-runs.ts`.
- `src/lib/hooks/use-source-upload.ts`.
- `src/lib/hooks/use-source-health.ts`.
- `src/lib/api/schemas/admin-sources.ts` — hand-written Zod mirror.
- `src/mocks/handlers/admin-sources.ts` — MSW handlers with run-progress simulation.
- `src/test/e2e/kaynak-yonetimi-e2e.test.tsx` — full-flow E2E.
- `src/components/kaynak-yonetimi/_components/*.test.tsx` — component tests (6 files).
- `src/lib/hooks/admin-sources-hooks.test.tsx` — hook tests.
- `src/components/nav/nav.tsx` — add the nav link to `/kaynak-yonetimi` (gated by role).
- `src/app/layout.tsx` — possibly add a global `Toaster` if not already present (for the redirect flash).

**`docs/`**
- `docs/runbooks/add-new-legal-source.md`.
- `docs/runbooks/source-update-process.md`.
- `docs/runbooks/reindexing.md`.

## 12. Risks

| Severity | Risk | Mitigation |
|---|---|---|
| **MEDIUM** | Connector / catalog drift — a row in `legal_sources` may reference a `code` that has no connector implementation. | `POST /v1/admin/sources` validates connector existence at creation time (returns `400 CONNECTOR_NOT_FOUND`). `GET /v1/admin/sources` includes a `connectorMissing` boolean per row, computed by checking `ConnectorRegistry.has(code)`. The `source-table` renders a yellow warning icon when `connectorMissing` is true. The "Senkronla" action is disabled in that state. |
| **MEDIUM** | Manual upload file persistence — uploads saved to local `UPLOAD_DIR`; worker restarts lose in-flight uploads. | Documented in the upload runbook (§10.1). Object storage (S3-compatible) is a follow-up (§13). For the MVP, this is acceptable because uploads are explicitly admin-initiated and rare. The `storagePath` is stored in the `SourceSyncJob` payload, so the worker can re-derive it from the run row if needed. |
| **MEDIUM** | BullMQ retry without DB idempotency — BullMQ's at-least-once delivery can cause the same document to be ingested twice. | `persistDocument` UPSERTs on `(source_id, official_identifier)` via Drizzle's `.onConflictDoUpdate`. The chunk delete-and-insert is idempotent. Re-ingest of an unchanged document is a no-op (returns `false` from `persistDocument`). The `markRunning` call is also idempotent: it only sets the status if the run is currently `pending`, and is a no-op if the run is already `running` (which shouldn't happen in practice, but the guard prevents a second worker from double-running). |
| **MEDIUM** | The `is_active varchar(8)` smell — the legacy column stores the literal strings `'true'` / `'false'` rather than a boolean. | The API parses the string at the boundary (in the route handler / Drizzle mapping) and exposes it as a boolean in the JSON response. The DB column is not changed in this phase. The follow-up is §13 item 7. |
| **LOW** | Admin seed leaks credentials in dev — `admin@hukukos.local / admin` is a known dev credential. | The seed script refuses to run when `NODE_ENV === 'production'`. The seed is documented as dev-only in the runbook. No real secret is committed. The `admin` user can only be created by re-running the seed script; the API does not expose a "create user" endpoint in this phase. |
| **LOW** | Polling cost — `useSourceRun` polls every 2 seconds while a run is `running`. With few admins and few runs per day, this is negligible. | If polling becomes a bottleneck, the follow-up is SSE on a `/v1/admin/sources/:id/sync-runs/:runId/events` endpoint (§13). At the MVP scale (a handful of admins, a few runs per day), 30 polls per run × a few admins × a few runs is a non-issue. |
| **LOW** | `is_official` semantically overlaps with `authority` — both could be interpreted as "is this an official source". | The spec is clear: `is_official` is a boolean the admin toggles per source; `authority` is a free-text field (e.g., "Yargıtay", "Resmî Gazete"). The UI surfaces them in different places (toggle in the table, text in the detail card). No overlap in the data model. |
| **LOW** | Worker timeout — a sync run that takes longer than BullMQ's default timeout (24 hours) would be marked `failed` by BullMQ. | For the MVP this is not a concern (no source is expected to take that long). If a source needs a longer timeout, the follow-up is a per-source timeout config (§13). The `markFailed` path handles the timeout correctly. |

## 13. Explicitly Deferred

These items are out of scope for this MVP. Each one lands on `.claude/session/TASK_STATE.md` as a still-required follow-up so they are not silently dropped.

1. **Per-document fan-out (Approach 2)** — when a real-network connector ingests, putting each document in its own BullMQ job. This is required before any real-network connector (Turkey TR-configs going live) is enabled. For the MVP, sync runs are single-job. This is a meaningful change to the worker: the handler would be split into a "per-run" handler that discovers and enqueues per-doc handlers, and a "per-doc" handler that calls `persistDocument` for one document. The retry semantics get richer (one doc can fail without failing the whole run) but the run row's `docsFailed` counter needs an atomic increment.

2. **Real scraping for `tr-constitution`, Resmî Gazete, `mevzuat.gov.tr`** — each gets its own runbook + TOS review + connector implementation. All 8 Turkey configs stay `acknowledged: false` in this phase. The `official_search_page_placeholder` connector is the placeholder; the real implementation for each source is a separate project.

3. **Per-phase retry endpoint + SSE for live progress** — no `POST /:id/sync-runs/:runId/retry` and no SSE on run progress. UI polls. The follow-up is an SSE endpoint at `/v1/admin/sources/:id/sync-runs/:runId/events` that streams step transitions as they happen. The data is already in `sync_run.steps[]`; the SSE endpoint just needs to push diffs.

4. **Object storage for uploads** — local `UPLOAD_DIR` only. The follow-up swaps the `storagePath` semantics to an S3 key and uses a presigned URL for the worker to fetch the file. The API surface does not change.

5. **DELETE endpoints** — no `DELETE /v1/admin/sources/:id`. Disabling is `PATCH isActive: false`. The follow-up adds a soft-delete with a `deleted_at` column; the read endpoints filter out soft-deleted sources.

6. **`legal_source_sync_errors` as a separate table** — only if JSONB queries on `steps[].error` and `error` become a bottleneck. The MVP uses the JSONB fields directly. The follow-up migrates per-doc errors to a child table with a foreign key to `legal_source_sync_runs.id` and an index on `(run_id, document_id)`.

7. **Backfill proper boolean for legacy `is_active varchar(8)`** — known tech debt. The MVP parses the string at the API boundary. The follow-up adds a migration that (a) adds a new `is_active_bool boolean` column, (b) backfills from the varchar, (c) swaps the column name, (d) drops the varchar. This is a one-time data migration with a brief read-only window; out of scope for the MVP.

8. **Scheduled / cron syncs (BullMQ repeat jobs)** — only manual triggers exist in this phase. Adding BullMQ repeat jobs is a follow-up. The follow-up adds a `cron` field to `SourceInfo` and a small `SchedulerService` in the worker that registers repeat jobs on startup.

9. **Per-source timeout config** — all runs use the BullMQ default. The follow-up adds a `timeoutMs` field to `SourceInfo` and threads it through the job options.

10. **Multi-worker scaling** — the MVP uses `concurrency: 2` on a single worker process. The follow-up runs N worker processes behind the same BullMQ queue. No code change is required in the MVP; the follow-up is operational (deploy more workers).

## 14. Pre-Existing Parallel Work

The prior session handoff at `.claude/session/CURRENT_HANDOFF.md` describes the **Precedent Analyst** tasks E.1–E.4 (Zod schemas → API client → 6 hooks → MSW handlers + tests). **None of these have been started.**

Per the global priority model in `~/.claude/CLAUDE.md` (priority #1: current explicit user request, priority #2: project-level `CLAUDE.md` and repository instructions), the current Legal Source Admin request supersedes the Precedent Analyst work. The Precedent Analyst tasks are **not lost** — they are recorded here so they re-surface for explicit user decision when this phase ships.

When the Legal Source Admin MVP reaches the validation gate (§9) and the user signs off, the next session should:

1. Confirm the user still wants Precedent Analyst E.1–E.4 (vs. something else, vs. picking up where E.4 left off).
2. Re-anchor `.claude/session/CURRENT_HANDOFF.md` and `TASK_STATE.md` on the chosen next-phase.
3. Carry over the E.1–E.4 task list (now unblocked by Legal Source Admin) into the new plan.
4. Verify that the Precedent Analyst spec (`docs/superpowers/specs/2026-06-07-precedent-analyst-design.md`) is still valid — it was drafted in parallel and may have drifted.

This section exists so that, after this spec ships, the Precedent Analyst work is not forgotten or silently re-prioritized below an unrelated request.

## 15. Open Questions

None — all design decisions were locked via brainstorming AskUserQuestion exchanges.

### 15.1 Glossary

The terms below are used throughout the spec. They are listed here for the implementer's reference; some are project-wide terms, some are introduced by this spec.

- **Connector** — a class in `packages/legal-sources/src/connectors/impl/` that extends `BaseConnector` and implements `discover()` + `ingest()`. A connector is the runtime handle for a single legal source.
- **ConnectorRegistry** — the in-process registry of connectors, keyed by `sourceId`. Built once at API / worker startup. Read-only thereafter.
- **ConnectorType** — the 7-value TS union: `static_html | static_pdf | sitemap | manual_upload | api_json | official_search_page_placeholder | local_fixture`.
- **SourceInfo** — the catalog row shape in `legal_sources` (id, code, name, sourceType, jurisdiction, authority, canonicalUrl, description, is_active, is_official, acknowledged). Read by the `ConnectorRegistryBuilder` to construct connectors.
- **`acknowledged`** — a boolean on `SourceInfo` (currently stored as `is_acknowledged` or similar — to be confirmed by the implementer) that gates the `official_search_page_placeholder` connector's fetch. All 8 Turkey placeholder configs have `acknowledged: false` and will fail with `CONNECTOR_TOS_NOT_ACKNOWLEDGED` if a sync is attempted.
- **SourceSyncJob** — the BullMQ job payload for the `source-sync` queue. See §4.1.
- **SyncRun** — a row in `legal_source_sync_runs`. One per sync / reindex / upload attempt.
- **SyncRunStatus** — one of `pending | running | succeeded | partial | failed`. See §3.3.
- **SyncMode** — one of `sync | reindex | upload`. Determines which code path the worker takes.
- **SyncPhase** — one of `discover | fetch | normalize | chunk | index | validate`. The 6 rows in the timeline.
- **SyncPhaseStep** — an entry in `sync_run.steps[]`. See §3.2.
- **`runId`** — the UUID of a `legal_source_sync_runs` row. Returned to the client in `202` responses and used to poll run detail.
- **`sourceId`** — the UUID of a `legal_sources` row. The API parameter on every admin route.
- **`SourceDocument`** — the type returned by `BaseConnector.ingest()`. Contains the raw text, metadata, and checksum.
- **`SourceDocumentDiscovery`** — the type returned by `BaseConnector.discover()`. Contains a list of `externalId`s and minimal metadata. The worker's `discover` phase produces a list of these; the per-document loop then calls `ingest(discovery)` for each.
- **`persistDocument`** — the worker's only new write path. See §4.5.
- **`UPLOAD_DIR`** — the env var pointing to the local directory where manual uploads are persisted. Defaults to `./var/uploads` in dev.
- **Admin user** — a user with `role === 'admin'`. In the MVP, the only admin is the seeded `admin@hukukos.local`. Real admin assignment is out of scope.
- **Vertical MVP** — the design philosophy: ship a thin slice through every layer (web, API, worker, DB) for a small set of features, rather than a deep slice in one layer. See the `AskUserQuestion` exchange for this spec (decision #1).
- **`BaseConnector.ingest()`** — the single method on the connector layer that the worker uses. Returns `Result<SourceDocument, IngestError>`. The worker treats this as a black box.
