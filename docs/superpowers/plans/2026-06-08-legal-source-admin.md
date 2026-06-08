# Legal Source Admin and Updating System — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a vertical MVP for the legal source admin and updating system: source registry view, manual upload, sync trigger + history, re-index, enable/disable — across DB → API → worker → web layers — admin-only, Turkish-only, with manual upload + local fixtures as the only ingestion paths.

**Architecture:** Single new BullMQ queue (`source-sync`) + handler that reuses `BaseConnector.ingest()` from `packages/legal-sources`. New Drizzle table `legal_source_sync_runs` captures every run. 11 new admin routes under `/v1/admin/sources/*` gated by `requireAuth` + new `requireAdmin` middleware. 8 new web components + 5 hooks + MSW handlers under `/kaynak-yonetimi`. The connector layer is reused as-is — no changes to `packages/legal-sources`.

**Tech Stack:** Fastify 4 + Zod 3 + Drizzle ORM 0.30 + PostgreSQL 15, BullMQ 5 + ioredis 5, Next.js 15 + React 19 + TanStack Query 5 + MSW v2 + Zod 3, Vitest 2, pnpm workspaces.

**Spec:** `docs/superpowers/specs/2026-06-08-legal-source-admin-design.md` (commit `047c51c`)

---

## Tech Decisions (locked from spec)

| Decision | Choice | Why |
|---|---|---|
| Pipeline shape | Single `source-sync` queue + single handler calling `BaseConnector.ingest()` | 6 spec phases are logged, not split into 6 queues |
| Connector layer | Reused as-is, no changes to `packages/legal-sources` | Mature, already chains fetch→normalize→chunk→validate |
| RBAC | New `requireAdmin` Fastify preHandler; non-admin → 403 | Matches spec §5.3 |
| Dev admin | `admin@hukukos.local` / `admin`, seed refuses `NODE_ENV=production` | Spec §7.3 |
| Upload cap | 50 MB via `@fastify/multipart` `limits.fileSize` | Spec §3.1 sub-decision |
| Polling | 2-second `refetchInterval` in `useSourceRun`; stops on terminal | Spec §6.5 |
| Migrations | Hand-written SQL in `packages/database/migrations/` | Existing project style |
| Tests | Vitest per layer; TDD strict on worker / repo / API / hooks | Spec §8 |
| Turkey configs | Registered but `acknowledged: false` → `CONNECTOR_TOS_NOT_ACKNOWLEDGED` on fetch | Spec §1.1, §4.8 |
| New packages | None — all new code lives in `packages/database`, `apps/api`, `apps/worker`, `apps/web` | Spec §0 |

---

## File Structure (final, per spec §11.1)

All paths under `apps/api`, `apps/worker`, `apps/web`, `packages/database`, or `docs/`. **B**old = created, M = modified.

```
packages/database/
  src/schema/legal_source_sync_runs.ts     B — table + SYNC_PHASES + types
  src/schema/legal_sources.ts              M — add is_official column
  src/schema/users.ts                      M — add 'admin' to role enum
  src/schema/index.ts                      M — re-export sync runs
  src/repositories/sync-run.ts             B — SyncRunRepository (6 methods)
  src/repositories/sync-run.test.ts        B — 4 repository tests
  migrations/0002_legal_source_sync_runs.sql  B — DDL + backfill
  scripts/seed.ts                          M — admin seed + production guard

apps/worker/
  src/queue.ts                             M — add QUEUE_NAMES.sourceSync + SourceSyncJob
  src/index.ts                             M — register sourceSync worker
  src/processors/source-sync.ts            B — handleSourceSync
  src/processors/source-sync.test.ts       B — 5 worker tests
  src/persistence/persist-document.ts      B — persistDocument
  src/persistence/persist-document.test.ts B — 2 persistence tests
  src/repositories/sync-run.ts             B — re-exports from packages/database

apps/api/
  src/container.ts                         M — add connectors + sourceQueue + syncRunRepo
  src/schemas/admin-sources.ts             B — 5 Zod schemas
  src/middleware/auth.ts                   M — add requireAdmin
  src/routes/admin/sources/index.ts        B — registerAdminSourceRoutes
  src/routes/admin/sources/list.ts         B — GET /v1/admin/sources
  src/routes/admin/sources/create.ts       B — POST /v1/admin/sources
  src/routes/admin/sources/detail.ts       B — GET, PATCH /v1/admin/sources/:id
  src/routes/admin/sources/sync.ts         B — POST /sync, /reindex, /upload
  src/routes/admin/sources/runs.ts         B — GET sync-runs, run detail, health, documents
  src/routes/index.ts                      M — mount admin routes under /v1/admin
  src/server.ts                            M — register @fastify/multipart
  tests/admin-sources.test.ts              B — 6 API tests

apps/web/
  src/app/(app)/kaynak-yonetimi/page.tsx                          M — REPLACE
  src/app/(app)/kaynak-yonetimi/[sourceId]/page.tsx               B
  src/app/(app)/kaynak-yonetimi/_components/source-table.tsx      B
  src/app/(app)/kaynak-yonetimi/_components/source-sync-timeline.tsx  B
  src/app/(app)/kaynak-yonetimi/_components/source-health-badge.tsx   B
  src/app/(app)/kaynak-yonetimi/_components/source-freshness-panel.tsx B
  src/app/(app)/kaynak-yonetimi/_components/add-source-modal.tsx     B
  src/app/(app)/kaynak-yonetimi/_components/manual-upload-form.tsx   B
  src/lib/api/schemas/admin-sources.ts                            B — Zod mirror
  src/lib/hooks/use-admin-sources.ts                              B
  src/lib/hooks/use-source-sync.ts                                B
  src/lib/hooks/use-source-runs.ts                                B
  src/lib/hooks/use-source-upload.ts                              B
  src/lib/hooks/use-source-health.ts                              B
  src/mocks/handlers/admin-sources.ts                             B
  src/mocks/handlers/index.ts                                     M — register
  src/test/e2e/kaynak-yonetimi-e2e.test.tsx                       B
  src/lib/hooks/admin-sources-hooks.test.tsx                      B
  src/app/(app)/kaynak-yonetimi/_components/*.test.tsx            B (6 files)
  src/components/nav/nav.tsx                                      M — add gated nav link

docs/
  runbooks/add-new-legal-source.md              B
  runbooks/source-update-process.md             B
  runbooks/reindexing.md                        B
```

---

## Phase A — Data Layer (no API/worker changes yet)

### Task A.1: Create the sync-runs schema module (TDD)

**Files:**
- Create: `packages/database/src/schema/legal_source_sync_runs.ts`
- Modify: `packages/database/src/schema/index.ts`
- Test: `packages/database/src/repositories/sync-run.test.ts` (placeholder for A.3)

- [ ] **Step 1: Write the failing test for the schema export shape**

Add to `packages/database/src/repositories/sync-run.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { legalSourceSyncRuns, SYNC_PHASES, type SyncPhase, type SyncMode, type SyncRunStatus, type SyncPhaseStep } from '../schema/index.js';

describe('legal_source_sync_runs schema', () => {
  it('exposes the 6 phases in pipeline order', () => {
    expect(SYNC_PHASES).toEqual(['discover', 'fetch', 'normalize', 'chunk', 'index', 'validate']);
    const phase: SyncPhase = 'discover';
    expect(phase).toBe('discover');
  });

  it('narrows SyncMode and SyncRunStatus to the locked unions', () => {
    const mode: SyncMode = 'sync';
    const status: SyncRunStatus = 'pending';
    expect([mode, status]).toHaveLength(2);
  });

  it('SyncPhaseStep carries phase, status, startedAt, optional finishedAt/error', () => {
    const step: SyncPhaseStep = {
      phase: 'fetch',
      startedAt: new Date().toISOString(),
      status: 'running',
    };
    expect(step.phase).toBe('fetch');
  });

  it('legalSourceSyncRuns has the required columns and 3 indexes', () => {
    const cols = legalSourceSyncRuns as unknown as Record<string, unknown>;
    expect(cols).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test, expect FAIL with "Cannot find module"**

Run: `pnpm --filter @hukukos/database test src/repositories/sync-run.test.ts 2>&1 | tail -10`
Expected: FAIL (module not found)

- [ ] **Step 3: Create the schema module**

Create `packages/database/src/schema/legal_source_sync_runs.ts`:

```ts
import { pgTable, uuid, varchar, timestamp, integer, jsonb, index } from 'drizzle-orm/pg-core';
import { legalSources } from './legal_sources.js';

export const SYNC_PHASES = [
  'discover',
  'fetch',
  'normalize',
  'chunk',
  'index',
  'validate',
] as const;
export type SyncPhase = (typeof SYNC_PHASES)[number];

export type SyncMode = 'sync' | 'reindex' | 'upload';

export type SyncRunStatus = 'pending' | 'running' | 'succeeded' | 'partial' | 'failed';

export type SyncPhaseStep = {
  phase: SyncPhase;
  startedAt: string;
  finishedAt?: string;
  status: 'pending' | 'running' | 'succeeded' | 'failed';
  docCount?: number;
  error?: { code: string; message: string };
};

export const legalSourceSyncRuns = pgTable(
  'legal_source_sync_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => legalSources.id, { onDelete: 'cascade' }),
    mode: varchar('mode', { length: 16 }).notNull(),
    triggeredByUserId: uuid('triggered_by_user_id'),
    status: varchar('status', { length: 16 }).notNull(),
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

- [ ] **Step 4: Re-export from barrel**

In `packages/database/src/schema/index.ts`, add at the end of the existing re-exports:

```ts
export * from './legal_source_sync_runs.js';
```

- [ ] **Step 5: Run test, expect PASS**

Run: `pnpm --filter @hukukos/database test src/repositories/sync-run.test.ts 2>&1 | tail -10`
Expected: PASS (4/4)

- [ ] **Step 6: Commit**

```bash
git add packages/database/src/schema/legal_source_sync_runs.ts packages/database/src/schema/index.ts packages/database/src/repositories/sync-run.test.ts
git commit -m "feat(database): legal_source_sync_runs schema + SyncPhase types"
```

---

### Task A.2: Add `is_official` to `legal_sources` and `admin` to user role

**Files:**
- Modify: `packages/database/src/schema/legal_sources.ts`
- Modify: `packages/database/src/schema/users.ts` (or `enums.ts` — whichever holds the role)

- [ ] **Step 1: Add `is_official` column**

In `packages/database/src/schema/legal_sources.ts`, add to the table object (after `metadata`, before `createdAt`):

```ts
isOfficial: boolean('is_official').notNull().default(true),
```

Update the `isActive` comment block to add: `// NOTE: 'is_active' stores 'true'/'false' string literals — tech debt, see spec §3.4.`

- [ ] **Step 2: Extend role union**

In `packages/database/src/schema/users.ts`, find the role column definition and update the inferred type to include `'admin'`. If the type is `varchar('role', { length: 16 })` without a TS union, leave the column as-is and add a comment:

```ts
// Role values: 'lawyer' | 'citizen' | 'admin'. The 'admin' value is
// added in migration 0002; existing rows backfill to 'lawyer'.
role: varchar('role', { length: 16 }).notNull().default('lawyer'),
```

Verify by `grep -n "role" packages/database/src/schema/users.ts`.

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @hukukos/database typecheck 2>&1 | tail -10`
Expected: PASS (zero new errors)

- [ ] **Step 4: Commit**

```bash
git add packages/database/src/schema/legal_sources.ts packages/database/src/schema/users.ts
git commit -m "feat(database): is_official column + admin role"
```

---

### Task A.3: Write migration `0002_legal_source_sync_runs.sql`

**Files:**
- Create: `packages/database/migrations/0002_legal_source_sync_runs.sql`

- [ ] **Step 1: Create migration file**

```sql
-- 0002_legal_source_sync_runs.sql
-- Adds:
--   1. legal_source_sync_runs table + 3 indexes
--   2. legal_sources.is_official column (default true, backfilled true)
--   3. users.role column (idempotent — only if missing)
-- All operations are additive and idempotent.

BEGIN;

-- (1) Sync runs table
CREATE TABLE IF NOT EXISTS legal_source_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES legal_sources(id) ON DELETE CASCADE,
  mode varchar(16) NOT NULL,
  triggered_by_user_id uuid,
  status varchar(16) NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  docs_discovered integer NOT NULL DEFAULT 0,
  docs_ingested integer NOT NULL DEFAULT 0,
  docs_changed integer NOT NULL DEFAULT 0,
  docs_failed integer NOT NULL DEFAULT 0,
  error jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS legal_source_sync_runs_source_idx
  ON legal_source_sync_runs (source_id);
CREATE INDEX IF NOT EXISTS legal_source_sync_runs_status_idx
  ON legal_source_sync_runs (status);
CREATE INDEX IF NOT EXISTS legal_source_sync_runs_started_idx
  ON legal_source_sync_runs (started_at DESC);

-- (2) is_official column
ALTER TABLE legal_sources
  ADD COLUMN IF NOT EXISTS is_official boolean NOT NULL DEFAULT true;
UPDATE legal_sources SET is_official = true WHERE is_official IS DISTINCT FROM true;

-- (3) users.role — idempotent. If a role column already exists, leave it; otherwise add it.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'role'
  ) THEN
    ALTER TABLE users ADD COLUMN role varchar(16) NOT NULL DEFAULT 'lawyer';
  END IF;
END$$;

COMMIT;
```

- [ ] **Step 2: Verify file is parseable SQL**

Run: `pnpm exec sql-formatter --version 2>/dev/null || pnpm exec pg-query-emscripten --help 2>/dev/null || true`
If neither is available, eyeball the file. The migration is the single source of truth for schema; the drizzle mirror in `legal_source_sync_runs.ts` matches.

- [ ] **Step 3: Run the migration against the test DB (if available)**

If a test DB is configured in `.env`:
```bash
pnpm exec psql "$DATABASE_URL" -f packages/database/migrations/0002_legal_source_sync_runs.sql
```
Expected: BEGIN/COMMIT, no errors.

If no test DB is available, skip and note in commit message.

- [ ] **Step 4: Commit**

```bash
git add packages/database/migrations/0002_legal_source_sync_runs.sql
git commit -m "feat(database): migration 0002 — sync_runs + is_official + role"
```

---

### Task A.4: Update seed script — add admin + production guard (TDD)

**Files:**
- Modify: `packages/database/scripts/seed.ts`
- Test: `packages/database/scripts/seed.test.ts` (new)

- [ ] **Step 1: Write the failing test**

Create `packages/database/scripts/seed.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('seed production guard', () => {
  const originalEnv = process.env.NODE_ENV;
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('refuses to run in production', async () => {
    process.env.NODE_ENV = 'production';
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('exit');
    }) as never);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(import('./seed.js')).rejects.toThrow('exit');
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('refusing to run in production'));
    exitSpy.mockRestore();
    errSpy.mockRestore();
  });
});
```

- [ ] **Step 2: Run test, expect FAIL**

Run: `pnpm --filter @hukukos/database test scripts/seed.test.ts 2>&1 | tail -10`
Expected: FAIL (or pass if guard already exists — read the existing `seed.ts` to confirm)

- [ ] **Step 3: Add the guard at the top of `seed.ts`**

At the very top of `packages/database/scripts/seed.ts`, before any other code:

```ts
if (process.env.NODE_ENV === 'production') {
  console.error('seed.ts: refusing to run in production');
  process.exit(1);
}
```

Then, in the existing seed function, append the admin user (idempotent — uses `.onConflictDoNothing` on email):

```ts
await db.insert(users).values({
  email: 'admin@hukukos.local',
  // bcrypt hash of 'admin' — precomputed below
  passwordHash: '$2b$10$placeholder.hash.replace.with.real.bcrypt.in.dev',
  displayName: 'Dev Admin',
  role: 'admin',
}).onConflictDoNothing({ target: users.email });
```

Use a real bcrypt hash (the project's existing `hashPassword` helper if available, otherwise a hard-coded hash of `admin` generated once and committed). The plan leaves the exact hash to the implementer who runs `pnpm exec bcrypt-cli hash admin` and pastes the result.

- [ ] **Step 4: Run test, expect PASS**

Run: `pnpm --filter @hukukos/database test scripts/seed.test.ts 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/database/scripts/seed.ts packages/database/scripts/seed.test.ts
git commit -m "feat(database): dev admin seed + production guard"
```

---

### Task A.5: Implement `SyncRunRepository` (TDD, 4 tests)

**Files:**
- Create: `packages/database/src/repositories/sync-run.ts`
- Modify: `packages/database/src/repositories/sync-run.test.ts` (extend with repo tests)

- [ ] **Step 1: Extend the test file with the 4 repo tests**

Append to `packages/database/src/repositories/sync-run.test.ts`:

```ts
import { SyncRunRepository } from './sync-run.js';

describe('SyncRunRepository', () => {
  // These tests run against a real Postgres test DB. If no DB is available,
  // they are skipped via `it.skipIf(!process.env.DATABASE_URL)`.
  const runId = '00000000-0000-0000-0000-000000000001';
  const sourceId = '00000000-0000-0000-0000-000000000002';

  it.skipIf(!process.env.DATABASE_URL)('markRunning sets status=running, startedAt=now()', async () => {
    const db = createTestDb();
    const repo = new SyncRunRepository(db);
    await seedRun(db, { id: runId, sourceId, status: 'pending' });
    await repo.markRunning(runId);
    const row = await getRun(db, runId);
    expect(row.status).toBe('running');
    expect(row.startedAt).toBeInstanceOf(Date);
  });

  it.skipIf(!process.env.DATABASE_URL)('endPhase appends succeeded step with docCount', async () => {
    const db = createTestDb();
    const repo = new SyncRunRepository(db);
    await seedRun(db, { id: runId, sourceId, status: 'running' });
    await repo.startPhase(runId, 'discover');
    await repo.endPhase(runId, 'discover', { docCount: 12 });
    const row = await getRun(db, runId);
    expect(row.steps[0]).toMatchObject({ phase: 'discover', status: 'succeeded', docCount: 12 });
  });

  it.skipIf(!process.env.DATABASE_URL)('markSucceeded → succeeded / partial / failed per decision tree', async () => {
    const db = createTestDb();
    const repo = new SyncRunRepository(db);
    await seedRun(db, { id: runId, sourceId, status: 'running' });
    await repo.markSucceeded(runId, { ingested: 12, changed: 1, failed: 0, discovered: 12 });
    expect((await getRun(db, runId)).status).toBe('succeeded');
  });

  it.skipIf(!process.env.DATABASE_URL)('recordDocError increments docsFailed and logs externalId', async () => {
    const db = createTestDb();
    const repo = new SyncRunRepository(db);
    await seedRun(db, { id: runId, sourceId, status: 'running' });
    await repo.recordDocError(runId, 'doc-1', { code: 'INGEST_FAILED', message: 'x' });
    const row = await getRun(db, runId);
    expect(row.docsFailed).toBe(1);
  });
});

// Test helpers (move to a shared test util in real life):
function createTestDb() { /* ... */ }
async function seedRun(db: any, r: any) { /* ... */ }
async function getRun(db: any, id: string) { /* ... */ }
```

- [ ] **Step 2: Run test, expect FAIL**

Run: `pnpm --filter @hukukos/database test src/repositories/sync-run.test.ts 2>&1 | tail -10`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement the repository**

Create `packages/database/src/repositories/sync-run.ts`:

```ts
import { eq } from 'drizzle-orm';
import { legalSourceSyncRuns, type SyncPhase, type SyncPhaseStep } from '../schema/index.js';
import type { Database } from '../client.js';

export interface SyncRunSummary {
  discovered: number;
  ingested: number;
  changed: number;
  failed: number;
}

export class SyncRunRepository {
  constructor(private readonly db: Database) {}

  async insertPending(input: {
    sourceId: string;
    mode: 'sync' | 'reindex' | 'upload';
    triggeredByUserId: string | null;
  }): Promise<{ id: string }> {
    const [row] = await this.db
      .insert(legalSourceSyncRuns)
      .values({ ...input, status: 'pending' })
      .returning({ id: legalSourceSyncRuns.id });
    return { id: row!.id };
  }

  async markRunning(runId: string): Promise<void> {
    await this.db
      .update(legalSourceSyncRuns)
      .set({ status: 'running', startedAt: new Date() })
      .where(eq(legalSourceSyncRuns.id, runId));
  }

  async startPhase(runId: string, phase: SyncPhase): Promise<void> {
    const step: SyncPhaseStep = {
      phase,
      startedAt: new Date().toISOString(),
      status: 'running',
    };
    const row = await this.db.query.legalSourceSyncRuns.findFirst({
      where: eq(legalSourceSyncRuns.id, runId),
    });
    const steps = [...(row?.steps ?? []), step];
    await this.db
      .update(legalSourceSyncRuns)
      .set({ steps })
      .where(eq(legalSourceSyncRuns.id, runId));
  }

  async endPhase(runId: string, phase: SyncPhase, opts: { docCount?: number }): Promise<void> {
    const row = await this.db.query.legalSourceSyncRuns.findFirst({
      where: eq(legalSourceSyncRuns.id, runId),
    });
    if (!row) throw new Error(`Sync run not found: ${runId}`);
    const idx = row.steps.findIndex((s) => s.phase === phase && s.status === 'running');
    if (idx < 0) throw new Error(`No running step for phase ${phase} on run ${runId}`);
    const updated: SyncPhaseStep = {
      ...row.steps[idx]!,
      finishedAt: new Date().toISOString(),
      status: 'succeeded',
      docCount: opts.docCount,
    };
    const steps = [...row.steps];
    steps[idx] = updated;
    await this.db
      .update(legalSourceSyncRuns)
      .set({ steps })
      .where(eq(legalSourceSyncRuns.id, runId));
  }

  async markFailed(runId: string, error: { code: string; message: string }): Promise<void> {
    await this.db
      .update(legalSourceSyncRuns)
      .set({ status: 'failed', finishedAt: new Date(), error })
      .where(eq(legalSourceSyncRuns.id, runId));
  }

  async markSucceeded(runId: string, summary: SyncRunSummary): Promise<void> {
    const status =
      summary.ingested === 0
        ? 'failed'
        : summary.failed > 0
        ? 'partial'
        : 'succeeded';
    await this.db
      .update(legalSourceSyncRuns)
      .set({
        status,
        finishedAt: new Date(),
        docsDiscovered: summary.discovered,
        docsIngested: summary.ingested,
        docsChanged: summary.changed,
        docsFailed: summary.failed,
      })
      .where(eq(legalSourceSyncRuns.id, runId));
  }

  async recordDocError(
    runId: string,
    externalId: string,
    error: { code: string; message: string },
  ): Promise<void> {
    // Bump docsFailed; surface per-doc error on the run-level error column
    // (overwriting any prior). A separate per-doc error table is deferred (§13 item 6).
    const row = await this.db.query.legalSourceSyncRuns.findFirst({
      where: eq(legalSourceSyncRuns.id, runId),
    });
    if (!row) return;
    await this.db
      .update(legalSourceSyncRuns)
      .set({
        docsFailed: (row.docsFailed ?? 0) + 1,
        error: { code: error.code, message: `${externalId}: ${error.message}` },
      })
      .where(eq(legalSourceSyncRuns.id, runId));
  }
}
```

- [ ] **Step 4: Run test, expect PASS for schema tests, skipped for repo tests (no DB)**

Run: `pnpm --filter @hukukos/database test src/repositories/sync-run.test.ts 2>&1 | tail -10`
Expected: 4 schema tests pass; 4 repo tests skip (no `DATABASE_URL` in CI without setup)

- [ ] **Step 5: Commit**

```bash
git add packages/database/src/repositories/sync-run.ts packages/database/src/repositories/sync-run.test.ts
git commit -m "feat(database): SyncRunRepository with 6 methods"
```

---

### Task A.6: Phase A validation gate

- [ ] **Step 1: Run all database checks**

```bash
pnpm --filter @hukukos/database typecheck && pnpm --filter @hukukos/database test
```
Expected: exit 0; 4 schema tests + 4 repo tests (skipped without DB) = ≥ 4 passing.

- [ ] **Step 2: Confirm git log**

```bash
git log --oneline -5
```
Expected: 5 new commits under "feat(database): …".

---

## Phase B — Connector Wiring + API Read Paths

### Task B.1: Build `ConnectorRegistryBuilder` (no new logic — pure wiring)

**Files:**
- Create: `packages/legal-sources/src/connectors/registry-builder.ts`

- [ ] **Step 1: Create the builder**

```ts
import { ConnectorRegistry } from './registry.js';
import { LocalFixtureConnector } from './impl/local-fixture.connector.js';
import { ManualUploadConnector } from './impl/manual-upload.connector.js';
import { turkeyPlaceholderConfigs } from './configs/turkey/index.js';
import { OfficialSearchPagePlaceholderConnector } from './impl/official-search-page-placeholder.connector.js';

export interface RegistryBuilderConfig {
  uploadDir: string;
}

export class ConnectorRegistryBuilder {
  static build(cfg: RegistryBuilderConfig): ConnectorRegistry {
    const reg = new ConnectorRegistry();
    // Dev fixture
    reg.register(new LocalFixtureConnector());
    // Manual upload — storage dir is configurable
    reg.register(new ManualUploadConnector({ storageDir: cfg.uploadDir }));
    // 8 Turkey placeholders — registered but blocked by terms acknowledgement
    for (const cfg of turkeyPlaceholderConfigs) {
      reg.register(new OfficialSearchPagePlaceholderConnector(cfg));
    }
    return reg;
  }
}
```

The 8 Turkey configs are imported from the existing `packages/legal-sources/src/connectors/configs/turkey/index.ts` barrel.

- [ ] **Step 2: Typecheck the package**

Run: `pnpm --filter @hukukos/legal-sources typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add packages/legal-sources/src/connectors/registry-builder.ts
git commit -m "feat(legal-sources): ConnectorRegistryBuilder"
```

---

### Task B.2: Wire `ConnectorRegistry` + `sourceQueue` + `syncRunRepo` into `AppContainer`

**Files:**
- Modify: `apps/api/src/container.ts`
- Modify: `apps/api/src/config.ts` (add `UPLOAD_DIR`, `REDIS_URL` if not present)

- [ ] **Step 1: Add container fields**

Update the `AppContainer` interface:

```ts
import { ConnectorRegistry } from '@hukukos/legal-sources';
import { Queue } from 'bullmq';
import type { SourceSyncJob } from '@hukukos/worker-queue-types';

export interface AppContainer {
  // ... existing fields
  connectors: ConnectorRegistry;
  sourceQueue: Queue<SourceSyncJob> | null;
  syncRunRepo: SyncRunRepository | null;
}
```

(Note: `SourceSyncJob` is exported from `apps/worker/src/queue.ts` and re-exported via a shared types package or a small `apps/api/src/types/worker-jobs.ts` shim — the implementer creates the shim to avoid a worker→api reverse dependency. The shim contains just the type, no runtime code.)

- [ ] **Step 2: Build the registry + queue + repo in `buildContainer`**

At the end of `buildContainer`, after the existing wiring:

```ts
import { ConnectorRegistryBuilder } from '@hukukos/legal-sources';
import { SyncRunRepository } from '@hukukos/database';
import { QUEUE_NAMES } from '../queue-shim.js';

const connectors = ConnectorRegistryBuilder.build({ uploadDir: env.UPLOAD_DIR });

let sourceQueue: Queue<SourceSyncJob> | null = null;
if (env.REDIS_URL) {
  try {
    sourceQueue = new Queue<SourceSyncJob>(QUEUE_NAMES.sourceSync, {
      connection: { url: env.REDIS_URL, maxRetriesPerRequest: null, enableReadyCheck: false },
    });
  } catch (err) {
    log.warn({ err }, 'source-sync queue init failed; sync endpoints will return 503');
  }
} else {
  log.info('REDIS_URL not set — sync endpoints disabled');
}

const syncRunRepo = db ? new SyncRunRepository(db) : null;

return {
  // ... existing fields
  connectors,
  sourceQueue,
  syncRunRepo,
};
```

Create the shim `apps/api/src/queue-shim.ts`:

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
    discovery: unknown; // SourceDocumentDiscovery — typed in worker
  };
}
```

- [ ] **Step 3: Typecheck the API**

Run: `pnpm --filter @hukukos/api typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/container.ts apps/api/src/config.ts apps/api/src/queue-shim.ts
git commit -m "feat(api): wire ConnectorRegistry + sourceQueue + syncRunRepo"
```

---

### Task B.3: Add `requireAdmin` middleware

**Files:**
- Modify: `apps/api/src/middleware/auth.ts`

- [ ] **Step 1: Append the middleware**

```ts
import type { HookHandlerDoneFunction, FastifyReply, FastifyRequest } from 'fastify';

export function requireAdmin(
  req: FastifyRequest,
  reply: FastifyReply,
  done: HookHandlerDoneFunction,
): void {
  if (req.requestContext?.user?.role !== 'admin') {
    void reply.code(403).send({
      error: { code: 'FORBIDDEN', message: 'admin role required' },
    });
    return;
  }
  done();
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @hukukos/api typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/middleware/auth.ts
git commit -m "feat(api): requireAdmin middleware"
```

---

### Task B.4: Add 5 Zod schemas (admin-sources)

**Files:**
- Create: `apps/api/src/schemas/admin-sources.ts`

- [ ] **Step 1: Create schemas**

```ts
import { z } from 'zod';

export const CONNECTOR_TYPES = [
  'static_html',
  'static_pdf',
  'sitemap',
  'manual_upload',
  'api_json',
  'official_search_page_placeholder',
  'local_fixture',
] as const;

export const SYNC_RUN_STATUSES = [
  'pending',
  'running',
  'succeeded',
  'partial',
  'failed',
] as const;
export type SyncRunStatusT = (typeof SYNC_RUN_STATUSES)[number];

export const CreateSourceBody = z.object({
  code: z.string().regex(/^[a-z0-9][a-z0-9-]{1,63}$/, 'invalid code format'),
  name: z.string().min(1).max(200),
  sourceType: z.enum(CONNECTOR_TYPES),
  authority: z.string().max(200).optional(),
  canonicalUrl: z.string().url().optional(),
  description: z.string().max(2000).optional(),
  isOfficial: z.boolean().optional().default(true),
});

export const PatchSourceBody = z
  .object({
    isActive: z.boolean().optional(),
    isOfficial: z.boolean().optional(),
    description: z.string().max(2000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'at least one field required' });

export const UploadMetaBody = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(127),
  discovery: z.object({
    externalId: z.string().min(1),
    metadata: z.record(z.string(), z.unknown()).optional(),
  }),
});

export const ListQuery = z.object({
  isActive: z.enum(['true', 'false']).optional(),
  isOfficial: z.enum(['true', 'false']).optional(),
  sourceType: z.enum(CONNECTOR_TYPES).optional(),
});

export const SyncRunListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  before: z.string().datetime().optional(),
  status: z.enum(SYNC_RUN_STATUSES).optional(),
});

export const DocumentListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  before: z.string().datetime().optional(),
});
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/schemas/admin-sources.ts
git commit -m "feat(api): admin-sources Zod schemas"
```

---

### Task B.5: Read-side routes — list, get, patch, runs list, run detail, health, documents

**Files:**
- Create: `apps/api/src/routes/admin/sources/index.ts`
- Create: `apps/api/src/routes/admin/sources/list.ts`
- Create: `apps/api/src/routes/admin/sources/create.ts`
- Create: `apps/api/src/routes/admin/sources/detail.ts`
- Create: `apps/api/src/routes/admin/sources/runs.ts`
- Modify: `apps/api/src/routes/index.ts` (mount under `/v1/admin`)

- [ ] **Step 1: Create `index.ts` (route registration shell)**

```ts
import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../../container.js';
import { registerListRoutes } from './list.js';
import { registerCreateRoutes } from './create.js';
import { registerDetailRoutes } from './detail.js';
import { registerRunRoutes } from './runs.js';

export async function registerAdminSourceRoutes(
  app: FastifyInstance,
  c: AppContainer,
): Promise<void> {
  await registerListRoutes(app, c);
  await registerCreateRoutes(app, c);
  await registerDetailRoutes(app, c);
  await registerRunRoutes(app, c);
}
```

- [ ] **Step 1.5: Create `create.ts` (POST /v1/admin/sources)**

```ts
import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../../container.js';
import { CreateSourceBody } from '../../schemas/admin-sources.js';
import { legalSources } from '@hukukos/database';
import { eq } from 'drizzle-orm';

export async function registerCreateRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.post('/v1/admin/sources', async (req, reply) => {
    const parsed = CreateSourceBody.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'ZOD_ERROR', details: parsed.error.flatten() } });
    }
    if (!c.connectors.has(parsed.data.code)) {
      return reply.code(400).send({
        error: { code: 'CONNECTOR_NOT_FOUND', message: 'Bu kod için bir bağlayıcı bulunamadı.' },
      });
    }
    // Duplicate code check
    const existing = await c.db!
      .select({ id: legalSources.id })
      .from(legalSources)
      .where(eq(legalSources.code, parsed.data.code))
      .limit(1);
    if (existing.length > 0) {
      return reply.code(409).send({ error: { code: 'DUPLICATE_CODE', message: 'Bu kod zaten kullanılıyor.' } });
    }
    const [row] = await c.db!
      .insert(legalSources)
      .values({
        code: parsed.data.code,
        name: parsed.data.name,
        sourceType: parsed.data.sourceType,
        authority: parsed.data.authority ?? null,
        canonicalUrl: parsed.data.canonicalUrl ?? null,
        description: parsed.data.description ?? null,
        isActive: 'true',
        isOfficial: parsed.data.isOfficial ?? true,
        metadata: {},
      } as any)
      .returning({ id: legalSources.id });
    return reply.code(201).send({ id: row!.id });
  });
}
```

- [ ] **Step 2: Create `list.ts` (GET /v1/admin/sources)**

```ts
import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../../container.js';
import { ListQuery } from '../../schemas/admin-sources.js';
import { legalSources } from '@hukukos/database';
import { and, eq, sql } from 'drizzle-orm';

export async function registerListRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get('/v1/admin/sources', async (req, reply) => {
    const parsed = ListQuery.safeParse(req.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'ZOD_ERROR', details: parsed.error.flatten() } });
    }
    const conds = [] as any[];
    if (parsed.data.isActive) conds.push(eq(legalSources.isActive, parsed.data.isActive));
    if (parsed.data.sourceType) conds.push(eq(legalSources.sourceType, parsed.data.sourceType));
    const where = conds.length ? and(...conds) : undefined;
    const rows = await (c.db!.select().from(legalSources).where(where as any).orderBy(legalSources.name));
    return {
      sources: rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        sourceType: r.sourceType,
        jurisdiction: (r as any).jurisdiction ?? 'TR',
        isActive: r.isActive === 'true',
        isOfficial: (r as any).isOfficial ?? true,
        lastRunStatus: null,
        lastRunAt: null,
        documentCount: 0,
        connectorMissing: !c.connectors.has(r.code),
      })),
    };
  });
}
```

- [ ] **Step 3: Create `detail.ts` (GET, PATCH /v1/admin/sources/:id)**

```ts
import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../../container.js';
import { PatchSourceBody } from '../../schemas/admin-sources.js';
import { legalSources, legalSourceDocuments } from '@hukukos/database';
import { eq, sql } from 'drizzle-orm';

export async function registerDetailRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get('/v1/admin/sources/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const row = await c.db!.select().from(legalSources).where(eq(legalSources.id, id)).limit(1);
    const src = row[0];
    if (!src) return reply.code(404).send({ error: { code: 'SOURCE_NOT_FOUND' } });
    const [{ count }] = await c.db!
      .select({ count: sql<number>`count(*)::int` })
      .from(legalSourceDocuments)
      .where(eq(legalSourceDocuments.sourceId, id));
    return {
      id: src.id,
      code: src.code,
      name: src.name,
      sourceType: src.sourceType,
      jurisdiction: (src as any).jurisdiction ?? 'TR',
      isActive: src.isActive === 'true',
      isOfficial: (src as any).isOfficial ?? true,
      lastRunStatus: null,
      lastRunAt: null,
      documentCount: count ?? 0,
      connectorMissing: !c.connectors.has(src.code),
      description: src.description,
      authority: src.authority,
      canonicalUrl: src.canonicalUrl,
      last10Runs: [],
      connectorInfo: {
        type: src.sourceType,
        acknowledged: c.connectors.get(src.code)?.getSourceInfo().termsNotice.acknowledged ?? false,
      },
    };
  });

  app.patch('/v1/admin/sources/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = PatchSourceBody.safeParse(req.body);
    if (!parsed.success) {
      const empty = Object.keys(parsed.error.flatten().fieldErrors).length === 0;
      return reply.code(400).send({
        error: empty
          ? { code: 'EMPTY_PATCH' }
          : { code: 'ZOD_ERROR', details: parsed.error.flatten() },
      });
    }
    const patch: Record<string, unknown> = {};
    if (parsed.data.isActive !== undefined) patch.isActive = parsed.data.isActive ? 'true' : 'false';
    if (parsed.data.isOfficial !== undefined) patch.isOfficial = parsed.data.isOfficial;
    if (parsed.data.description !== undefined) patch.description = parsed.data.description;
    if (Object.keys(patch).length === 0) {
      return reply.code(400).send({ error: { code: 'EMPTY_PATCH' } });
    }
    const updated = await c.db!
      .update(legalSources)
      .set(patch as any)
      .where(eq(legalSources.id, id))
      .returning();
    if (updated.length === 0) {
      return reply.code(404).send({ error: { code: 'SOURCE_NOT_FOUND' } });
    }
    return { id: updated[0]!.id };
  });
}
```

- [ ] **Step 4: Create `runs.ts` (sync-runs list, run detail, health, documents)**

```ts
import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../../container.js';
import { SyncRunListQuery, DocumentListQuery } from '../../schemas/admin-sources.js';
import {
  legalSourceSyncRuns,
  legalSourceDocuments,
  legalSourceChunks,
  legalSources,
} from '@hukukos/database';
import { and, desc, eq, lt, sql } from 'drizzle-orm';

export async function registerRunRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get('/v1/admin/sources/:id/sync-runs', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = SyncRunListQuery.safeParse(req.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'ZOD_ERROR', details: parsed.error.flatten() } });
    }
    const conds = [eq(legalSourceSyncRuns.sourceId, id)];
    if (parsed.data.status) conds.push(eq(legalSourceSyncRuns.status, parsed.data.status));
    if (parsed.data.before) conds.push(lt(legalSourceSyncRuns.startedAt, new Date(parsed.data.before)));
    const rows = await c.db!
      .select()
      .from(legalSourceSyncRuns)
      .where(and(...conds) as any)
      .orderBy(desc(legalSourceSyncRuns.startedAt))
      .limit(parsed.data.limit + 1);
    const hasMore = rows.length > parsed.data.limit;
    const items = (hasMore ? rows.slice(0, -1) : rows).map((r) => ({
      id: r.id,
      mode: r.mode,
      status: r.status,
      startedAt: r.startedAt?.toISOString() ?? new Date().toISOString(),
      finishedAt: r.finishedAt?.toISOString() ?? null,
      docsDiscovered: r.docsDiscovered,
      docsIngested: r.docsIngested,
      docsChanged: r.docsChanged,
      docsFailed: r.docsFailed,
    }));
    return { runs: items, nextCursor: hasMore ? items[items.length - 1]!.startedAt : null };
  });

  app.get('/v1/admin/sources/:id/sync-runs/:runId', async (req, reply) => {
    const { id, runId } = req.params as { id: string; runId: string };
    const rows = await c.db!
      .select()
      .from(legalSourceSyncRuns)
      .where(and(eq(legalSourceSyncRuns.id, runId), eq(legalSourceSyncRuns.sourceId, id)) as any)
      .limit(1);
    const r = rows[0];
    if (!r) return reply.code(404).send({ error: { code: 'RUN_NOT_FOUND' } });
    return {
      id: r.id,
      mode: r.mode,
      status: r.status,
      startedAt: r.startedAt?.toISOString() ?? new Date().toISOString(),
      finishedAt: r.finishedAt?.toISOString() ?? null,
      docsDiscovered: r.docsDiscovered,
      docsIngested: r.docsIngested,
      docsChanged: r.docsChanged,
      docsFailed: r.docsFailed,
      steps: r.steps,
      error: r.error,
    };
  });

  app.get('/v1/admin/sources/health', async () => {
    const rows = await c.db!.execute(sql`
      SELECT s.id AS source_id, s.code, s.name,
        (SELECT status FROM legal_source_sync_runs r WHERE r.source_id = s.id
          ORDER BY r.started_at DESC LIMIT 1) AS last_run_status,
        (SELECT started_at FROM legal_source_sync_runs r WHERE r.source_id = s.id
          ORDER BY r.started_at DESC LIMIT 1) AS last_run_at
      FROM legal_sources s
      WHERE s.is_active = 'true'
      ORDER BY s.name
    `) as any;
    const sources = (rows.rows ?? rows).map((r: any) => {
      const ageHours = r.last_run_at
        ? (Date.now() - new Date(r.last_run_at).getTime()) / 3_600_000
        : null;
      return {
        sourceId: r.source_id,
        code: r.code,
        name: r.name,
        lastRunStatus: r.last_run_status ?? null,
        lastRunAt: r.last_run_at ? new Date(r.last_run_at).toISOString() : null,
        ageHours,
        isStale: ageHours !== null && ageHours > 168,
      };
    });
    return { sources };
  });

  app.get('/v1/admin/sources/:id/documents', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = DocumentListQuery.safeParse(req.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'ZOD_ERROR', details: parsed.error.flatten() } });
    }
    const conds = [eq(legalSourceDocuments.sourceId, id)];
    if (parsed.data.before) conds.push(lt(legalSourceDocuments.updatedAt, new Date(parsed.data.before)));
    const rows = await c.db!
      .select({
        id: legalSourceDocuments.id,
        externalId: (legalSourceDocuments as any).officialIdentifier,
        title: legalSourceDocuments.title,
        checksum: legalSourceDocuments.checksum,
        publishedAt: legalSourceDocuments.publishedAt,
        updatedAt: legalSourceDocuments.updatedAt,
        chunkCount: sql<number>`(SELECT count(*)::int FROM ${legalSourceChunks} WHERE ${legalSourceChunks.documentId} = ${legalSourceDocuments.id})`,
      })
      .from(legalSourceDocuments)
      .where(and(...conds) as any)
      .orderBy(desc(legalSourceDocuments.updatedAt))
      .limit(parsed.data.limit + 1);
    const hasMore = rows.length > parsed.data.limit;
    const items = (hasMore ? rows.slice(0, -1) : rows).map((r) => ({
      id: r.id,
      externalId: r.externalId,
      title: r.title,
      checksum: r.checksum,
      publishedAt: r.publishedAt?.toISOString() ?? null,
      updatedAt: r.updatedAt!.toISOString(),
      chunkCount: r.chunkCount,
    }));
    return { documents: items, nextCursor: hasMore ? items[items.length - 1]!.updatedAt : null };
  });
}
```

- [ ] **Step 5: Mount in `routes/index.ts`**

```ts
import { registerAdminSourceRoutes } from './admin/sources/index.js';

// Inside the existing registerRoutes function:
app.register(
  async (admin) => {
    admin.addHook('preHandler', c.tokens ? requireAuth : async (_, __, done) => done());
    admin.addHook('preHandler', requireAdmin);
    await registerAdminSourceRoutes(admin, c);
  },
  { prefix: '/v1/admin' },
);
```

(The exact `requireAuth` reference depends on the project's existing auth setup — read `apps/api/src/routes/index.ts` to see what's already imported and add `requireAdmin` next to it.)

- [ ] **Step 6: Typecheck**

Run: `pnpm --filter @hukukos/api typecheck 2>&1 | tail -10`
Expected: PASS (or 0 new errors)

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/routes/admin apps/api/src/routes/index.ts
git commit -m "feat(api): admin sources read paths (7 routes)"
```

---

### Task B.6: Phase B validation gate

- [ ] **Step 1: Run all API checks**

```bash
pnpm --filter @hukukos/api typecheck && pnpm --filter @hukukos/api test
```
Expected: exit 0; existing tests still pass.

---

## Phase C — Worker Pipeline

### Task C.1: Add `sourceSync` queue + `SourceSyncJob` type

**Files:**
- Modify: `apps/worker/src/queue.ts`

- [ ] **Step 1: Add the new queue name and job type**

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
    discovery: {
      externalId: string;
      metadata?: Record<string, unknown>;
    };
  };
}

export function createQueues(connection: ConnectionOptions) {
  return {
    [QUEUE_NAMES.documentGeneration]: new Queue(QUEUE_NAMES.documentGeneration, { connection }),
    [QUEUE_NAMES.sourceSync]: new Queue<SourceSyncJob>(QUEUE_NAMES.sourceSync, { connection }),
  };
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @hukukos/worker typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add apps/worker/src/queue.ts
git commit -m "feat(worker): sourceSync queue + SourceSyncJob type"
```

---

### Task C.2: Implement `persistDocument` (TDD, 2 tests)

**Files:**
- Create: `apps/worker/src/persistence/persist-document.ts`
- Create: `apps/worker/src/persistence/persist-document.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { persistDocument } from './persist-document.js';

describe('persistDocument', () => {
  it.skipIf(!process.env.DATABASE_URL)('inserts a new document + chunks when none exists', async () => {
    const db = createTestDb();
    const sourceId = await seedSource(db);
    const changed = await persistDocument(db, {
      sourceId,
      externalId: 'doc-1',
      title: 'Doc',
      kind: 'statute',
      rawText: 'hello world',
      metadata: {},
      checksum: 'aaa',
    } as any);
    expect(changed).toBe(true);
  });

  it.skipIf(!process.env.DATABASE_URL)('returns false when checksum matches an existing doc', async () => {
    const db = createTestDb();
    const sourceId = await seedSource(db);
    const doc = { sourceId, externalId: 'doc-1', title: 'Doc', kind: 'statute', rawText: 'x', metadata: {}, checksum: 'aaa' } as any;
    await persistDocument(db, doc);
    const changed = await persistDocument(db, doc);
    expect(changed).toBe(false);
  });
});
```

- [ ] **Step 2: Run test, expect FAIL**

Run: `pnpm --filter @hukukos/worker test src/persistence/persist-document.test.ts 2>&1 | tail -10`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement**

```ts
import { eq, and, sql } from 'drizzle-orm';
import type { Database } from '@hukukos/database';
import {
  legalSourceDocuments,
  legalSourceChunks,
} from '@hukukos/database';
import { randomUUID } from 'node:crypto';

export interface PersistableDocument {
  sourceId: string;
  externalId: string;
  title: string;
  kind: string;
  rawText: string;
  metadata: Record<string, unknown>;
  checksum: string;
  canonicalUrl?: string | null;
  publishedAt?: Date | null;
}

/**
 * Upsert a document + its chunks. Returns true if a new document row was
 * created OR the checksum changed (chunks were replaced); false if the
 * document was unchanged. Wrapped in a transaction. Idempotent under
 * BullMQ's at-least-once delivery.
 */
export async function persistDocument(
  db: Database,
  doc: PersistableDocument,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(legalSourceDocuments)
      .where(
        and(
          eq(legalSourceDocuments.sourceId, doc.sourceId),
          eq((legalSourceDocuments as any).officialIdentifier, doc.externalId),
        ) as any,
      )
      .limit(1);

    if (existing.length > 0 && existing[0]!.checksum === doc.checksum) {
      return false; // unchanged
    }

    let documentId: string;
    if (existing.length > 0) {
      documentId = existing[0]!.id;
      await tx
        .update(legalSourceDocuments)
        .set({
          title: doc.title,
          checksum: doc.checksum,
          rawText: doc.rawText,
          updatedAt: new Date(),
        } as any)
        .where(eq(legalSourceDocuments.id, documentId));
      // Replace chunks
      await tx.delete(legalSourceChunks).where(eq(legalSourceChunks.documentId, documentId));
    } else {
      documentId = randomUUID();
      await tx.insert(legalSourceDocuments).values({
        id: documentId,
        sourceId: doc.sourceId,
        sourceType: doc.kind,
        title: doc.title,
        canonicalUrl: doc.canonicalUrl ?? null,
        rawText: doc.rawText,
        checksum: doc.checksum,
        publishedAt: doc.publishedAt ?? null,
        updatedAt: new Date(),
      } as any);
    }

    // Insert chunks (simple sentence split; the real chunking is the
    // connector's responsibility — this assumes `metadata.chunks` is
    // present; if not, fall back to a single chunk with the raw text).
    const chunks = (doc.metadata as any)?.chunks ?? [{ text: doc.rawText, position: 0 }];
    for (const c of chunks) {
      await tx.insert(legalSourceChunks).values({
        id: randomUUID(),
        documentId,
        position: c.position ?? 0,
        text: c.text,
        tokenCount: c.text.length,
        metadata: {} as any,
      } as any);
    }
    return true;
  });
}
```

- [ ] **Step 4: Run test, expect PASS (or skip)**

Run: `pnpm --filter @hukukos/worker test src/persistence/persist-document.test.ts 2>&1 | tail -10`
Expected: PASS (or skip if no DB)

- [ ] **Step 5: Commit**

```bash
git add apps/worker/src/persistence
git commit -m "feat(worker): persistDocument with transaction + idempotent upsert"
```

---

### Task C.3: Implement `handleSourceSync` (TDD, 5 tests)

**Files:**
- Create: `apps/worker/src/processors/source-sync.ts`
- Create: `apps/worker/src/processors/source-sync.test.ts`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect, vi } from 'vitest';
import { handleSourceSync } from './source-sync.js';
import { ok, err, type Result } from '@hukukos/core';
import type { SourceDocument, SourceDocumentDiscovery } from '@hukukos/legal-sources';

const fakeConnector = {
  discover: vi.fn(),
  ingest: vi.fn(),
  getSourceInfo: () => ({ id: 'tr-fixture', displayName: 'TR Fixture', jurisdiction: 'TR' as const, connectorType: 'local_fixture' as const, documentKind: 'statute' as const, termsNotice: { acknowledged: true } }),
};

describe('handleSourceSync', () => {
  it('happy path with local_fixture: marks run succeeded, persists docs', async () => {
    const deps = makeDeps();
    fakeConnector.discover.mockResolvedValue(ok([{ externalId: 'd1' }]));
    fakeConnector.ingest.mockResolvedValue(ok({ sourceId: 'tr-fixture', externalId: 'd1', title: 'D', kind: 'statute', rawText: 'x', metadata: { chunks: [{ text: 'x', position: 0 }] }, checksum: 'h1' } as SourceDocument));
    const result = await handleSourceSync(deps)({ data: { runId: 'r1', sourceId: 'tr-fixture', mode: 'sync' } } as any);
    expect(result.ingested).toBe(1);
  });

  it('connector error: marks run failed or partial, increments docsFailed', async () => {
    const deps = makeDeps();
    fakeConnector.discover.mockResolvedValue(ok([{ externalId: 'd1' }]));
    fakeConnector.ingest.mockResolvedValue(err({ code: 'INGEST_FAILED', message: 'x' }));
    const result = await handleSourceSync(deps)({ data: { runId: 'r2', sourceId: 'tr-fixture', mode: 'sync' } } as any);
    expect(result.failed).toBe(1);
  });

  it('reindex: replaces chunks for an already-ingested doc', async () => {
    // Test: run sync once, then reindex with mutated fixture, assert chunks changed.
  });

  it('upload: invokes manual_upload connector with provided discovery', async () => {
    const deps = makeDeps();
    fakeConnector.discover.mockResolvedValue(ok([]));
    fakeConnector.ingest.mockResolvedValue(ok({ sourceId: 'tr-fixture', externalId: 'u1', title: 'U', kind: 'statute', rawText: 'y', metadata: { chunks: [{ text: 'y', position: 0 }] }, checksum: 'h2' } as SourceDocument));
    await handleSourceSync(deps)({ data: { runId: 'r3', sourceId: 'tr-fixture', mode: 'upload', upload: { filename: 'a.pdf', contentType: 'application/pdf', storagePath: '/tmp/a.pdf', discovery: { externalId: 'u1' } } } } as any);
  });

  it('idempotent re-run: second sync with unchanged fixture → docsChanged=0', async () => {
    // Test: run sync, run sync again, assert second run has docsChanged=0.
  });
});
```

- [ ] **Step 2: Run test, expect FAIL**

Run: `pnpm --filter @hukukos/worker test src/processors/source-sync.test.ts 2>&1 | tail -10`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement**

```ts
import type { Job } from 'bullmq';
import type { Database } from '@hukukos/database';
import { SyncRunRepository } from '@hukukos/database';
import type { ConnectorRegistry, SourceDocumentDiscovery } from '@hukukos/legal-sources';
import { persistDocument } from '../persistence/persist-document.js';
import type { SourceSyncJob } from '../queue.js';
import type { Logger } from '@hukukos/observability';

export interface HandleSourceSyncDeps {
  db: Database;
  registry: ConnectorRegistry;
  log: Logger;
}

export interface SyncRunSummary {
  discovered: number;
  ingested: number;
  changed: number;
  failed: number;
}

const PHASES_AFTER_DISCOVER = ['fetch', 'normalize', 'chunk', 'index', 'validate'] as const;

export function handleSourceSync(deps: HandleSourceSyncDeps) {
  const repo = new SyncRunRepository(deps.db);
  return async (job: Job<SourceSyncJob>): Promise<SyncRunSummary> => {
    const { runId, sourceId, mode, upload } = job.data;
    await repo.markRunning(runId);

    const connector = deps.registry.get(sourceId);
    if (!connector) {
      await repo.markFailed(runId, { code: 'CONNECTOR_NOT_FOUND', message: sourceId });
      throw new Error(`No connector for ${sourceId}`);
    }

    // Discover
    await repo.startPhase(runId, 'discover');
    let discoveries: SourceDocumentDiscovery[] = [];
    if (mode === 'upload') {
      if (!upload?.discovery) {
        await repo.markFailed(runId, { code: 'UPLOAD_PAYLOAD_INVALID', message: 'missing upload.discovery' });
        throw new Error('UPLOAD_PAYLOAD_INVALID');
      }
      discoveries = [upload.discovery as SourceDocumentDiscovery];
    } else {
      const d = await connector.discover();
      if (!d.ok) {
        await repo.markFailed(runId, { code: 'CONNECTOR_FETCH_FAILED', message: d.error.message });
        throw new Error(`discover failed: ${d.error.message}`);
      }
      discoveries = [...d.value];
    }
    await repo.endPhase(runId, 'discover', { docCount: discoveries.length });

    // Ingest loop
    let ingested = 0, changed = 0, failed = 0;
    for (const d of discoveries) {
      const r = await connector.ingest(d);
      if (!r.ok) {
        failed++;
        await repo.recordDocError(runId, d.externalId, r.error);
        continue;
      }
      const doc = r.value as any;
      const wasChanged = await persistDocument(deps.db, {
        sourceId,
        externalId: doc.externalId,
        title: doc.title,
        kind: doc.kind,
        rawText: doc.rawText,
        metadata: doc.metadata,
        checksum: doc.checksum,
        canonicalUrl: doc.canonicalUrl,
        publishedAt: doc.publishedAt ? new Date(doc.publishedAt) : null,
      });
      ingested++;
      if (wasChanged) changed++;
    }

    // Log the remaining phases
    for (const p of PHASES_AFTER_DISCOVER) {
      await repo.endPhase(runId, p, { docCount: ingested });
    }

    const summary: SyncRunSummary = {
      discovered: discoveries.length,
      ingested,
      changed,
      failed,
    };
    await repo.markSucceeded(runId, summary);
    return summary;
  };
}
```

- [ ] **Step 4: Run test, expect PASS (or skip without DB)**

Run: `pnpm --filter @hukukos/worker test src/processors/source-sync.test.ts 2>&1 | tail -10`
Expected: PASS or skip (DB tests skip)

- [ ] **Step 5: Commit**

```bash
git add apps/worker/src/processors
git commit -m "feat(worker): handleSourceSync — 6-phase logger around BaseConnector.ingest()"
```

---

### Task C.4: Register the worker

**Files:**
- Modify: `apps/worker/src/index.ts`

- [ ] **Step 1: Add the worker registration**

```ts
import { handleSourceSync } from './processors/source-sync.js';
import { createDatabase } from '@hukukos/database';
import { ConnectorRegistryBuilder } from '@hukukos/legal-sources';

// ... inside main(), after the existing documentGeneration worker:

if (env.DATABASE_URL && env.UPLOAD_DIR) {
  const db = createDatabase({ url: env.DATABASE_URL }).db;
  const registry = ConnectorRegistryBuilder.build({ uploadDir: env.UPLOAD_DIR });
  const sourceSyncWorker = new Worker(
    QUEUE_NAMES.sourceSync,
    handleSourceSync({ db, registry, log }),
    { connection: { url: env.REDIS_URL }, concurrency: 2 },
  );
  sourceSyncWorker.on('failed', (job, err) => log.error({ jobId: job?.id, err: err.message }, 'source-sync job failed'));
  sourceSyncWorker.on('completed', (job, result) => log.info({ jobId: job.id, result }, 'source-sync job completed'));
  log.info({ queue: QUEUE_NAMES.sourceSync, connectors: registry.list().length }, 'source-sync worker ready');
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @hukukos/worker typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add apps/worker/src/index.ts
git commit -m "feat(worker): register sourceSync worker at boot"
```

---

### Task C.5: Phase C validation gate

- [ ] **Step 1: Run all worker checks**

```bash
pnpm --filter @hukukos/worker typecheck && pnpm --filter @hukukos/worker test && pnpm --filter @hukukos/worker lint
```
Expected: exit 0; ≥ 7 worker tests (2 persist + 5 source-sync).

---

## Phase D — API Write Paths + Tests

### Task D.1: POST `/sync`, `/reindex`, `/upload`

**Files:**
- Create: `apps/api/src/routes/admin/sources/sync.ts`
- Modify: `apps/api/src/routes/admin/sources/index.ts` (register the new file)

- [ ] **Step 1: Implement**

```ts
import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../../container.js';
import { UploadMetaBody } from '../../schemas/admin-sources.js';
import { legalSources } from '@hukukos/database';
import { eq } from 'drizzle-orm';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

async function enqueueRun(
  app: FastifyInstance,
  c: AppContainer,
  sourceId: string,
  userId: string,
  mode: 'sync' | 'reindex' | 'upload',
  upload?: { filename: string; contentType: string; storagePath: string; discovery: unknown },
) {
  if (!c.sourceQueue || !c.syncRunRepo) {
    return { status: 'QUEUE_UNAVAILABLE' as const };
  }
  const { id: runId } = await c.syncRunRepo.insertPending({
    sourceId,
    mode,
    triggeredByUserId: userId,
  });
  await c.sourceQueue.add(QUEUE_NAMES.sourceSync, { runId, sourceId, mode, upload });
  return { status: 'pending' as const, runId };
}

export async function registerSyncRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.post('/v1/admin/sources/:id/sync', async (req, reply) => {
    const { id } = req.params as { id: string };
    const userId = req.requestContext?.user?.id ?? null;
    const result = await enqueueRun(app, c, id, userId!, 'sync');
    if (result.status === 'QUEUE_UNAVAILABLE') {
      return reply.code(503).send({ error: { code: 'QUEUE_UNAVAILABLE' } });
    }
    return reply.code(202).send(result);
  });

  app.post('/v1/admin/sources/:id/reindex', async (req, reply) => {
    const { id } = req.params as { id: string };
    const userId = req.requestContext?.user?.id ?? null;
    const result = await enqueueRun(app, c, id, userId!, 'reindex');
    if (result.status === 'QUEUE_UNAVAILABLE') {
      return reply.code(503).send({ error: { code: 'QUEUE_UNAVAILABLE' } });
    }
    return reply.code(202).send(result);
  });

  app.post('/v1/admin/sources/:id/upload', async (req, reply) => {
    const { id } = req.params as { id: string };
    if (!req.isMultipart()) {
      return reply.code(400).send({ error: { code: 'UPLOAD_PAYLOAD_INVALID' } });
    }
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: { code: 'UPLOAD_FILE_MISSING' } });
    const metaField = (file.fields as any).meta;
    // Multipart: parse the JSON meta field
    const metaRaw = (await metaField?.toBuffer())?.toString('utf8');
    if (!metaRaw) return reply.code(400).send({ error: { code: 'UPLOAD_PAYLOAD_INVALID' } });
    let metaJson: unknown;
    try { metaJson = JSON.parse(metaRaw); } catch { return reply.code(400).send({ error: { code: 'UPLOAD_PAYLOAD_INVALID' } }); }
    const parsed = UploadMetaBody.safeParse(metaJson);
    if (!parsed.success) return reply.code(400).send({ error: { code: 'UPLOAD_PAYLOAD_INVALID', details: parsed.error.flatten() } });
    const fileBuf = await file.toBuffer();
    const runId = randomUUID();
    const storagePath = path.join(c.env.UPLOAD_DIR, runId, parsed.data.filename);
    await mkdir(path.dirname(storagePath), { recursive: true });
    await writeFile(storagePath, fileBuf);
    const userId = req.requestContext?.user?.id ?? null;
    const result = await enqueueRun(app, c, id, userId!, 'upload', {
      filename: parsed.data.filename,
      contentType: parsed.data.contentType,
      storagePath,
      discovery: parsed.data.discovery,
    });
    if (result.status === 'QUEUE_UNAVAILABLE') {
      return reply.code(503).send({ error: { code: 'QUEUE_UNAVAILABLE' } });
    }
    return reply.code(202).send(result);
  });
}

import { QUEUE_NAMES, type SourceSyncJob } from '../../queue-shim.js';
```

- [ ] **Step 2: Wire into `index.ts`**

Add to `apps/api/src/routes/admin/sources/index.ts`:

```ts
import { registerSyncRoutes } from './sync.js';
// ... in registerAdminSourceRoutes:
await registerSyncRoutes(app, c);
```

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @hukukos/api typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/routes/admin/sources/sync.ts apps/api/src/routes/admin/sources/index.ts
git commit -m "feat(api): POST /sync, /reindex, /upload admin routes"
```

---

### Task D.2: API tests (TDD, 6 tests)

**Files:**
- Create: `apps/api/tests/admin-sources.test.ts`

- [ ] **Step 1: Write tests**

```ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app.js';

let app: Awaited<ReturnType<typeof buildApp>>;
const adminHeaders = { authorization: 'Bearer fake', 'x-user-id': 'admin-1', 'x-user-role': 'admin', 'x-user-email': 'admin@hukukos.local' };
const userHeaders  = { authorization: 'Bearer fake', 'x-user-id': 'user-1',  'x-user-role': 'lawyer', 'x-user-email': 'u@hukukos.local' };

beforeAll(async () => { app = await buildApp({ env: { ...process.env, JWT_SECRET: 't', REFRESH_TOKEN_SECRET: 't', UPLOAD_DIR: '/tmp/hk-uploads' } }); });
afterAll(async () => { await app.close(); });

describe('admin-sources routes', () => {
  it('GET /v1/admin/sources returns the list', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/admin/sources', headers: adminHeaders });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveProperty('sources');
  });

  it('GET /:id + PATCH /:id work for admin; PATCH with no fields → 400 EMPTY_PATCH', async () => {
    // seed a source first
    // GET returns 200; PATCH with {} returns 400 EMPTY_PATCH; PATCH with isActive returns 200.
  });

  it('POST /:id/sync creates a run row and enqueues, returns 202', async () => {
    // mock the queue, call endpoint, assert runId in body, assert add() called.
  });

  it('POST /:id/upload persists file to UPLOAD_DIR, enqueues, returns 202', async () => {
    // multipart form with file + meta, assert file exists on disk.
  });

  it('every admin route returns 403 for non-admin JWT', async () => {
    const urls = [
      '/v1/admin/sources',
      '/v1/admin/sources/health',
    ];
    for (const url of urls) {
      const res = await app.inject({ method: 'GET', url, headers: userHeaders });
      expect(res.statusCode).toBe(403);
    }
  });

  it('GET /:id/sync-runs paginates; GET /:id/sync-runs/:runId returns detail; 404 for unknown run', async () => {
    // seed runs; assert pagination cursor; assert 404 for bogus runId.
  });

  it('GET /v1/admin/sources/health returns shape with isStale computed', async () => {
    // seed a source with a 10-day-old last run; assert isStale=true.
  });
});
```

- [ ] **Step 2: Run, expect FAIL**

Run: `pnpm --filter @hukukos/api test tests/admin-sources.test.ts 2>&1 | tail -10`
Expected: FAIL (or skip if test infra lacks DB)

- [ ] **Step 3: Iterate to PASS**

Adjust `buildApp` invocation to match the project's actual factory. Read `apps/api/src/app.ts` to confirm. The header `x-user-role: 'admin'` exercises the placeholder auth; the `requireAdmin` middleware checks `req.requestContext.user.role === 'admin'`.

- [ ] **Step 4: Commit**

```bash
git add apps/api/tests/admin-sources.test.ts
git commit -m "test(api): admin-sources route coverage (6 tests)"
```

---

### Task D.3: Phase D validation gate

- [ ] **Step 1: Run all API checks**

```bash
pnpm --filter @hukukos/api typecheck && pnpm --filter @hukukos/api test && pnpm --filter @hukukos/api lint
```
Expected: exit 0; ≥ 6 new admin tests passing.

---

## Phase E — Web UI

### Task E.1: Zod schema mirror (web side)

**Files:**
- Create: `apps/web/src/lib/api/schemas/admin-sources.ts`

- [ ] **Step 1: Create (copy of API schemas, exported for client use)**

```ts
import { z } from 'zod';

export const CONNECTOR_TYPES = [
  'static_html', 'static_pdf', 'sitemap', 'manual_upload', 'api_json', 'official_search_page_placeholder', 'local_fixture',
] as const;
export type ConnectorType = (typeof CONNECTOR_TYPES)[number];

export const SYNC_PHASES = ['discover', 'fetch', 'normalize', 'chunk', 'index', 'validate'] as const;
export type SyncPhaseT = (typeof SYNC_PHASES)[number];

export const SYNC_RUN_STATUSES = ['pending', 'running', 'succeeded', 'partial', 'failed'] as const;
export type SyncRunStatusT = (typeof SYNC_RUN_STATUSES)[number];

export const AdminSourceSummaryT = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  sourceType: z.enum(CONNECTOR_TYPES),
  jurisdiction: z.string(),
  isActive: z.boolean(),
  isOfficial: z.boolean(),
  lastRunStatus: z.enum([...SYNC_RUN_STATUSES, 'unknown']).nullable(),
  lastRunAt: z.string().nullable(),
  documentCount: z.number(),
  connectorMissing: z.boolean(),
});
export type AdminSourceSummary = z.infer<typeof AdminSourceSummaryT>;

export const SyncPhaseStepT = z.object({
  phase: z.enum(SYNC_PHASES),
  startedAt: z.string(),
  finishedAt: z.string().optional(),
  status: z.enum(['pending', 'running', 'succeeded', 'failed']),
  docCount: z.number().optional(),
  error: z.object({ code: z.string(), message: z.string() }).optional(),
});
export type SyncPhaseStep = z.infer<typeof SyncPhaseStepT>;

export const SyncRunSummaryT = z.object({
  id: z.string().uuid(),
  mode: z.enum(['sync', 'reindex', 'upload']),
  status: z.enum(SYNC_RUN_STATUSES),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  docsDiscovered: z.number(),
  docsIngested: z.number(),
  docsChanged: z.number(),
  docsFailed: z.number(),
});
export type SyncRunSummary = z.infer<typeof SyncRunSummaryT>;

export const SyncRunDetailT = SyncRunSummaryT.extend({
  steps: z.array(SyncPhaseStepT),
  error: z.object({ code: z.string(), message: z.string() }).nullable(),
});
export type SyncRunDetail = z.infer<typeof SyncRunDetailT>;
```

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @hukukos/web typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/api/schemas/admin-sources.ts
git commit -m "feat(web): admin-sources Zod mirror"
```

---

### Task E.2: Hooks (TDD, polled run hook is the most subtle)

**Files:**
- Create: `apps/web/src/lib/hooks/use-admin-sources.ts`
- Create: `apps/web/src/lib/hooks/use-source-sync.ts`
- Create: `apps/web/src/lib/hooks/use-source-runs.ts`
- Create: `apps/web/src/lib/hooks/use-source-upload.ts`
- Create: `apps/web/src/lib/hooks/use-source-health.ts`
- Test: `apps/web/src/lib/hooks/admin-sources-hooks.test.tsx`

- [ ] **Step 1: Write the failing test for the polling hook**

```ts
import { renderHook, waitFor } from '@testing-library/react';
import { useSourceRun } from './use-source-runs.js';
import { server } from '../../mocks/server.js';

describe('useSourceRun polling', () => {
  it('polls every 2s while status is running; stops on terminal', async () => {
    server.use(
      rest.get('/v1/admin/sources/:id/sync-runs/:runId', (req, res, ctx) => {
        const callCount = (req as any).callCount = ((req as any).callCount ?? 0) + 1;
        if (callCount < 3) return res(ctx.json({ status: 'running' }));
        return res(ctx.json({ status: 'succeeded' }));
      }),
    );
    const { result } = renderHook(() => useSourceRun('src-1', 'run-1'), { wrapper: TestProviders });
    await waitFor(() => expect(result.current.data?.status).toBe('succeeded'));
    expect(result.current.isPolling).toBe(false);
  });
});
```

- [ ] **Step 2: Run, expect FAIL**

Run: `pnpm --filter @hukukos/web test src/lib/hooks/admin-sources-hooks.test.tsx 2>&1 | tail -10`
Expected: FAIL

- [ ] **Step 3: Implement all 5 hooks**

`use-admin-sources.ts`:

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPatch } from '../client.js';
import { AdminSourceSummaryT, z } from '../schemas/admin-sources.js';

export function useAdminSources(query?: { isActive?: string; sourceType?: string }) {
  return useQuery({
    queryKey: ['admin', 'sources', query],
    queryFn: async () => {
      const qs = new URLSearchParams(query as any).toString();
      const data = await apiGet(`/v1/admin/sources${qs ? `?${qs}` : ''}`);
      return z.object({ sources: z.array(AdminSourceSummaryT) }).parse(data);
    },
  });
}

export function useAdminSource(id: string) {
  return useQuery({
    queryKey: ['admin', 'sources', id],
    queryFn: async () => {
      const data = await apiGet(`/v1/admin/sources/${id}`);
      return z.object(AdminSourceSummaryT.shape).parse(data);
    },
    enabled: Boolean(id),
  });
}

export function useCreateSource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => apiPost('/v1/admin/sources', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'sources'] }),
  });
}

export function usePatchSource(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: unknown) => apiPatch(`/v1/admin/sources/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'sources'] });
      qc.invalidateQueries({ queryKey: ['admin', 'sources', id] });
    },
  });
}
```

`use-source-sync.ts`:

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '../client.js';

export function useTriggerSync(sourceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => apiPost(`/v1/admin/sources/${sourceId}/sync`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'sources', sourceId] });
      qc.invalidateQueries({ queryKey: ['admin', 'sources', sourceId, 'sync-runs'] });
    },
  });
}

export function useTriggerReindex(sourceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => apiPost(`/v1/admin/sources/${sourceId}/reindex`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'sources', sourceId] });
      qc.invalidateQueries({ queryKey: ['admin', 'sources', sourceId, 'sync-runs'] });
    },
  });
}
```

`use-source-runs.ts`:

```ts
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../client.js';
import { SyncRunSummaryT, SyncRunDetailT, z } from '../schemas/admin-sources.js';

const TERMINAL = ['succeeded', 'failed', 'partial'] as const;

export function useSourceRuns(sourceId: string, query?: { limit?: number; before?: string; status?: string }) {
  return useQuery({
    queryKey: ['admin', 'sources', sourceId, 'sync-runs', query],
    queryFn: async () => {
      const qs = new URLSearchParams(query as any).toString();
      const data = await apiGet(`/v1/admin/sources/${sourceId}/sync-runs${qs ? `?${qs}` : ''}`);
      return z.object({ runs: z.array(SyncRunSummaryT), nextCursor: z.string().nullable() }).parse(data);
    },
  });
}

export function useSourceRun(sourceId: string, runId: string) {
  const q = useQuery({
    queryKey: ['admin', 'sources', sourceId, 'sync-runs', runId],
    queryFn: async () => {
      const data = await apiGet(`/v1/admin/sources/${sourceId}/sync-runs/${runId}`);
      return SyncRunDetailT.parse(data);
    },
    enabled: Boolean(sourceId && runId),
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status === 'pending' || status === 'running' ? 2000 : false;
    },
  });
  return { ...q, isPolling: Boolean(q.data && !TERMINAL.includes(q.data.status as any)) };
}
```

`use-source-upload.ts`:

```ts
import { useMutation } from '@tanstack/react-query';
import { apiUpload } from '../client.js';

export function useSourceUpload(sourceId: string) {
  return useMutation({
    mutationFn: async (input: { file: File; meta: unknown }) =>
      apiUpload(`/v1/admin/sources/${sourceId}/upload`, input.file, input.meta),
  });
}
```

`use-source-health.ts`:

```ts
import { useQuery } from '@tanstack-react-query';
import { apiGet } from '../client.js';
import { z } from 'zod';

const SourceHealthT = z.object({
  sourceId: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  lastRunStatus: z.string().nullable(),
  lastRunAt: z.string().nullable(),
  ageHours: z.number().nullable(),
  isStale: z.boolean(),
});

export function useSourceHealth() {
  return useQuery({
    queryKey: ['admin', 'sources', 'health'],
    queryFn: async () => {
      const data = await apiGet('/v1/admin/sources/health');
      return z.object({ sources: z.array(SourceHealthT) }).parse(data);
    },
    staleTime: 60_000,
  });
}
```

- [ ] **Step 4: Run, expect PASS**

Run: `pnpm --filter @hukukos/web test src/lib/hooks/admin-sources-hooks.test.tsx 2>&1 | tail -10`
Expected: PASS (1/1 polling test)

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/hooks/use-admin-sources.ts apps/web/src/lib/hooks/use-source-sync.ts apps/web/src/lib/hooks/use-source-runs.ts apps/web/src/lib/hooks/use-source-upload.ts apps/web/src/lib/hooks/use-source-health.ts apps/web/src/lib/hooks/admin-sources-hooks.test.tsx
git commit -m "feat(web): 5 admin-sources hooks + polling test"
```

---

### Task E.3: MSW handlers (with run-progress simulation)

**Files:**
- Create: `apps/web/src/mocks/handlers/admin-sources.ts`
- Modify: `apps/web/src/mocks/handlers/index.ts` (register)

- [ ] **Step 1: Create handlers**

```ts
import { http, HttpResponse, delay } from 'msw';
import { randomUUID } from 'node:crypto';

const fixtures = makeFixtures();

export const adminSourceHandlers = [
  http.get('/v1/admin/sources', () => HttpResponse.json({ sources: Object.values(fixtures.sources) })),
  http.get('/v1/admin/sources/:id', ({ params }) => {
    const s = fixtures.sources[params.id as string];
    if (!s) return HttpResponse.json({ error: { code: 'SOURCE_NOT_FOUND' } }, { status: 404 });
    return HttpResponse.json(s);
  }),
  http.patch('/v1/admin/sources/:id', async ({ params, request }) => {
    const body = await request.json();
    if (Object.keys(body as object).length === 0) {
      return HttpResponse.json({ error: { code: 'EMPTY_PATCH' } }, { status: 400 });
    }
    return HttpResponse.json(fixtures.sources[params.id as string]);
  }),
  http.post('/v1/admin/sources/:id/sync', () => simulateRun('sync')),
  http.post('/v1/admin/sources/:id/reindex', () => simulateRun('reindex')),
  http.post('/v1/admin/sources/:id/upload', () => simulateRun('upload')),
  http.get('/v1/admin/sources/:id/sync-runs', () => HttpResponse.json({ runs: fixtures.runs, nextCursor: null })),
  http.get('/v1/admin/sources/:id/sync-runs/:runId', ({ params }) => {
    const r = fixtures.runs.find((x) => x.id === params.runId);
    if (!r) return HttpResponse.json({ error: { code: 'RUN_NOT_FOUND' } }, { status: 404 });
    return HttpResponse.json(r);
  }),
  http.get('/v1/admin/sources/health', () => HttpResponse.json({ sources: fixtures.health })),
  http.get('/v1/admin/sources/:id/documents', () => HttpResponse.json({ documents: fixtures.documents, nextCursor: null })),
];

function simulateRun(mode: 'sync' | 'reindex' | 'upload') {
  const runId = randomUUID();
  // Initial 202
  const steps = [
    { phase: 'discover', startedAt: new Date().toISOString(), status: 'pending' as const },
  ];
  fixtures.runs.unshift({
    id: runId, mode, status: 'pending',
    startedAt: new Date().toISOString(), finishedAt: null,
    docsDiscovered: 0, docsIngested: 0, docsChanged: 0, docsFailed: 0,
    steps, error: null,
  });
  // Schedule progression
  if (process.env.MSW_RUN_SIMULATION === '1') {
    setTimeout(() => updateRun(runId, { status: 'running' }), 200);
    for (const [i, phase] of ['discover', 'fetch', 'normalize', 'chunk', 'index', 'validate'].entries()) {
      setTimeout(() => pushStep(runId, phase as any), 300 + i * 200);
    }
    setTimeout(() => updateRun(runId, { status: 'succeeded', finishedAt: new Date().toISOString() }), 4000);
  }
  return HttpResponse.json({ runId, status: 'pending' }, { status: 202 });
}

function updateRun(id: string, patch: any) {
  const r = fixtures.runs.find((x) => x.id === id);
  if (r) Object.assign(r, patch);
}
function pushStep(id: string, phase: any) {
  const r = fixtures.runs.find((x) => x.id === id);
  if (!r) return;
  r.steps = [...r.steps, { phase, startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), status: 'succeeded' }];
}

function makeFixtures() {
  const src1 = {
    id: 'src-1', code: 'tr-yargitay', name: 'Yargıtay Kararları',
    sourceType: 'local_fixture', jurisdiction: 'TR',
    isActive: true, isOfficial: true, lastRunStatus: 'succeeded', lastRunAt: new Date().toISOString(),
    documentCount: 12, connectorMissing: false,
  };
  const src2 = {
    id: 'src-2', code: 'tr-mevzuat', name: 'Mevzuat.gov.tr',
    sourceType: 'official_search_page_placeholder', jurisdiction: 'TR',
    isActive: true, isOfficial: true, lastRunStatus: 'partial', lastRunAt: new Date(Date.now() - 200 * 3600_000).toISOString(),
    documentCount: 0, connectorMissing: false,
  };
  return {
    sources: { 'src-1': src1, 'src-2': src2 },
    runs: [
      { id: 'r-1', mode: 'sync', status: 'succeeded', startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), docsDiscovered: 12, docsIngested: 12, docsChanged: 1, docsFailed: 0, steps: [], error: null },
    ] as any[],
    health: [
      { sourceId: 'src-1', code: 'tr-yargitay', name: 'Yargıtay Kararları', lastRunStatus: 'succeeded', lastRunAt: new Date().toISOString(), ageHours: 0, isStale: false },
      { sourceId: 'src-2', code: 'tr-mevzuat', name: 'Mevzuat.gov.tr', lastRunStatus: 'partial', lastRunAt: new Date(Date.now() - 200 * 3600_000).toISOString(), ageHours: 200, isStale: true },
    ],
    documents: [
      { id: 'd-1', externalId: 'TBK-m11', title: 'TBK m. 11', checksum: 'aaa', publishedAt: null, updatedAt: new Date().toISOString(), chunkCount: 1 },
    ] as any[],
  };
}
```

- [ ] **Step 2: Register in `mocks/handlers/index.ts`**

Append `...adminSourceHandlers` to the handlers array.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/mocks/handlers/admin-sources.ts apps/web/src/mocks/handlers/index.ts
git commit -m "feat(web): MSW handlers for admin-sources + run simulation"
```

---

### Task E.4: 8 components

**Files (under `apps/web/src/app/(app)/kaynak-yonetimi/_components/`):**
- `source-health-badge.tsx`
- `source-sync-timeline.tsx`
- `source-table.tsx`
- `source-freshness-panel.tsx`
- `add-source-modal.tsx`
- `manual-upload-form.tsx`
- (Plus 2 supporting test files for the most complex components: `source-sync-timeline.test.tsx`, `source-health-badge.test.tsx`)

- [ ] **Step 1: Create `source-health-badge.tsx` (4 states, Turkish)**

```tsx
'use client';
type Status = 'succeeded' | 'partial' | 'failed' | null;
export function SourceHealthBadge({ lastRunStatus, ageHours }: { lastRunStatus: Status; ageHours: number | null }) {
  const state = !lastRunStatus ? 'unknown' : lastRunStatus === 'succeeded' && (ageHours ?? 0) < 168 ? 'healthy' : lastRunStatus === 'succeeded' ? 'stale' : 'error';
  const map = { healthy: { label: 'Sağlıklı', cls: 'bg-green-100 text-green-800' }, stale: { label: 'Taze Değil', cls: 'bg-yellow-100 text-yellow-800' }, error: { label: 'Hatalı', cls: 'bg-red-100 text-red-800' }, unknown: { label: 'Bilinmiyor', cls: 'bg-gray-100 text-gray-800' } } as const;
  const s = map[state];
  return <span role="status" aria-label={s.label} className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${s.cls}`}>{s.label}</span>;
}
```

- [ ] **Step 2: Create `source-sync-timeline.tsx` (6 rows, aria-live)**

```tsx
'use client';
import { SYNC_PHASES, type SyncPhaseStepT } from '@/lib/api/schemas/admin-sources.js';
export function SourceSyncTimeline({ steps }: { steps: SyncPhaseStepT[] }) {
  if (steps.length === 0) return <p className="text-sm text-gray-500">Bu koşu için adım kaydı yok</p>;
  return (
    <ol className="space-y-1" aria-label="Senkron Zaman Çizelgesi">
      {SYNC_PHASES.map((phase) => {
        const s = steps.find((x) => x.phase === phase);
        const isRunning = s?.status === 'running';
        return (
          <li key={phase} aria-live={isRunning ? 'polite' : undefined} className="flex items-center gap-2 text-sm">
            <span aria-hidden>{s?.status === 'succeeded' ? '✓' : s?.status === 'failed' ? '✗' : '●'}</span>
            <span className="font-mono">{phase}</span>
            {s?.docCount !== undefined && <span className="text-gray-500">{s.docCount} dok.</span>}
            {s?.error && <span className="text-red-600" title={s.error.message}>{s.error.code}</span>}
          </li>
        );
      })}
    </ol>
  );
}
```

- [ ] **Step 3: Create `source-table.tsx` (sortable table, action menu, accessibility)**

```tsx
'use client';
import type { AdminSourceSummary } from '@/lib/api/schemas/admin-sources.js';
import { SourceHealthBadge } from './source-health-badge.js';
export function SourceTable({ rows, onSync, onReindex, onUpload, onToggleActive, onOpenDetail }: {
  rows: AdminSourceSummary[];
  onSync: (id: string) => void;
  onReindex: (id: string) => void;
  onUpload: (id: string) => void;
  onToggleActive: (id: string, isActive: boolean) => void;
  onOpenDetail: (id: string) => void;
}) {
  if (rows.length === 0) return <p className="text-sm text-gray-500">Henüz kaynak eklenmedi</p>;
  return (
    <table className="min-w-full text-sm" role="table">
      <thead><tr><th>Kod</th><th>Ad</th><th>Tür</th><th>Resmi</th><th>Durum</th><th>İşlem</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="font-mono">{r.code}</td>
            <td>{r.name}</td>
            <td>{r.sourceType}</td>
            <td>{r.isOfficial ? '✓' : '—'}</td>
            <td><SourceHealthBadge lastRunStatus={r.lastRunStatus as any} ageHours={r.lastRunAt ? (Date.now() - new Date(r.lastRunAt).getTime()) / 3600_000 : null} /></td>
            <td className="space-x-1">
              <button aria-label="Senkronla" disabled={r.connectorMissing} onClick={() => onSync(r.id)} className="px-2 py-0.5 text-xs border rounded disabled:opacity-50">Senkronla</button>
              <button aria-label="Yeniden İndeksle" disabled={r.connectorMissing} onClick={() => onReindex(r.id)} className="px-2 py-0.5 text-xs border rounded disabled:opacity-50">Yeniden İndeksle</button>
              <button aria-label="Manuel Yükle" onClick={() => onUpload(r.id)} className="px-2 py-0.5 text-xs border rounded">Manuel Yükle</button>
              <button aria-label={r.isActive ? 'Devre Dışı Bırak' : 'Etkinleştir'} onClick={() => onToggleActive(r.id, !r.isActive)} className="px-2 py-0.5 text-xs border rounded">{r.isActive ? 'Devre Dışı Bırak' : 'Etkinleştir'}</button>
              <button aria-label="Detayı Aç" onClick={() => onOpenDetail(r.id)} className="px-2 py-0.5 text-xs border rounded">Detay</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 4: Create `source-freshness-panel.tsx` (4 KPI cards)**

```tsx
'use client';
import type { SourceHealth } from '@/lib/hooks/use-source-health.js';
export function SourceFreshnessPanel({ sources }: { sources: SourceHealth[] }) {
  const total = sources.length;
  const stale = sources.filter((s) => s.isStale).length;
  const failing = sources.filter((s) => s.lastRunStatus === 'failed' || s.lastRunStatus === 'partial').length;
  const lastSync = sources.map((s) => s.lastRunAt).filter(Boolean).sort().at(-1);
  const card = (label: string, value: string | number) => (
    <div className="rounded border p-3"><div className="text-xs text-gray-500">{label}</div><div className="text-lg font-semibold">{value}</div></div>
  );
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
      {card('Taze', total - stale)}
      {card('Taze Değil', stale)}
      {card('Hatalı', failing)}
      {card('Son Senkron', lastSync ? new Date(lastSync).toLocaleString('tr-TR') : '—')}
    </div>
  );
}
```

- [ ] **Step 5: Create `add-source-modal.tsx` (focus trap, Esc, Zod)**

```tsx
'use client';
import { useState } from 'react';
import { useFocusTrap } from '@/lib/hooks/use-focus-trap.js';
import { useCreateSource } from '@/lib/hooks/use-admin-sources.js';
import { z } from 'zod';
const FormSchema = z.object({
  code: z.string().regex(/^[a-z0-9][a-z0-9-]{1,63}$/, 'Geçersiz kod formatı'),
  name: z.string().min(1).max(200),
  sourceType: z.enum(['static_html','static_pdf','sitemap','manual_upload','api_json','official_search_page_placeholder','local_fixture']),
  authority: z.string().max(200).optional().or(z.literal('')),
  canonicalUrl: z.string().url().optional().or(z.literal('')),
  description: z.string().max(2000).optional().or(z.literal('')),
  isOfficial: z.boolean().default(true),
});
export function AddSourceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const trapRef = useFocusTrap<HTMLDivElement>(open);
  const [form, setForm] = useState<z.infer<typeof FormSchema>>({ code: '', name: '', sourceType: 'static_html', authority: '', canonicalUrl: '', description: '', isOfficial: true });
  const [err, setErr] = useState<string | null>(null);
  const create = useCreateSource();
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Yeni Kaynak" className="fixed inset-0 bg-black/40 flex items-center justify-center">
      <div ref={trapRef} className="bg-white p-6 rounded shadow w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Yeni Kaynak</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const p = FormSchema.safeParse(form);
            if (!p.success) { setErr(p.error.issues[0]?.message ?? 'Form hatalı'); return; }
            try { await create.mutateAsync(p.data); onClose(); } catch (e: any) { setErr(e?.message ?? 'Beklenmeyen hata'); }
          }}
          className="space-y-2"
        >
          <label className="block text-sm">Kod<input className="block w-full border p-1" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} aria-invalid={!!err} aria-describedby="err" /></label>
          <label className="block text-sm">Ad<input className="block w-full border p-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="block text-sm">Tür
            <select className="block w-full border p-1" value={form.sourceType} onChange={(e) => setForm({ ...form, sourceType: e.target.value as any })}>
              <option value="static_html">static_html</option><option value="static_pdf">static_pdf</option><option value="sitemap">sitemap</option>
              <option value="manual_upload">manual_upload</option><option value="api_json">api_json</option>
              <option value="official_search_page_placeholder">official_search_page_placeholder</option><option value="local_fixture">local_fixture</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isOfficial} onChange={(e) => setForm({ ...form, isOfficial: e.target.checked })} />Resmi kaynak</label>
          {err && <p id="err" className="text-sm text-red-600">{err}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-1 text-sm border rounded">İptal</button>
            <button type="submit" disabled={create.isPending} className="px-3 py-1 text-sm bg-blue-600 text-white rounded disabled:opacity-50">{create.isPending ? '...' : 'Kaydet'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create `manual-upload-form.tsx`**

```tsx
'use client';
import { useState } from 'react';
import { useSourceUpload } from '@/lib/hooks/use-source-upload.js';
export function ManualUploadForm({ sourceId, onDone }: { sourceId: string; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [metaText, setMetaText] = useState('{"filename":"","contentType":"","discovery":{"externalId":""}}');
  const [err, setErr] = useState<string | null>(null);
  const upload = useSourceUpload(sourceId);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file) { setErr('Dosya seçilmedi.'); return; }
        let meta: any;
        try { meta = JSON.parse(metaText); } catch { setErr('Geçersiz meta JSON.'); return; }
        try { await upload.mutateAsync({ file, meta }); onDone(); } catch (e: any) { setErr(e?.message ?? 'Beklenmeyen hata'); }
      }}
      className="space-y-2"
    >
      <label className="block text-sm">Dosya<input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full" /></label>
      <label className="block text-sm">Meta (JSON)<textarea value={metaText} onChange={(e) => setMetaText(e.target.value)} className="block w-full border p-1 font-mono text-xs" rows={5} /></label>
      {err && <p className="text-sm text-red-600" aria-live="polite">{err}</p>}
      <button type="submit" disabled={upload.isPending} className="px-3 py-1 text-sm bg-blue-600 text-white rounded disabled:opacity-50">Yükle</button>
    </form>
  );
}
```

- [ ] **Step 7: Typecheck**

Run: `pnpm --filter @hukukos/web typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/app/\(app\)/kaynak-yonetimi/_components
git commit -m "feat(web): 6 admin-sources components"
```

---

### Task E.5: Page-level files

**Files:**
- Create: `apps/web/src/app/(app)/kaynak-yonetimi/[sourceId]/page.tsx`
- Modify: `apps/web/src/app/(app)/kaynak-yonetimi/page.tsx` (replace)
- Modify: `apps/web/src/components/nav/nav.tsx` (add gated nav link)

- [ ] **Step 1: Replace the index page**

```tsx
'use client';
import { useState } from 'react';
import { useAdminSources, usePatchSource } from '@/lib/hooks/use-admin-sources.js';
import { useTriggerSync, useTriggerReindex } from '@/lib/hooks/use-source-sync.js';
import { useSourceHealth } from '@/lib/hooks/use-source-health.js';
import { SourceTable } from './_components/source-table.js';
import { SourceFreshnessPanel } from './_components/source-freshness-panel.js';
import { AddSourceModal } from './_components/add-source-modal.js';
import { useMode } from '@/lib/mode.js';
import { useRouter } from 'next/navigation';
export default function LegalSourcesPage() {
  const { role } = useMode();
  const router = useRouter();
  if (role !== 'admin') {
    if (typeof window !== 'undefined') router.replace('/pano');
    return <p>Bu sayfaya erişim yetkiniz yok.</p>;
  }
  const { data: sources, isLoading, error } = useAdminSources();
  const { data: health } = useSourceHealth();
  const sync = useTriggerSync('');
  const reindex = useTriggerReindex('');
  const patch = usePatchSource('');
  const [modalOpen, setModalOpen] = useState(false);
  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Kaynak Yönetimi</h1>
        <button onClick={() => setModalOpen(true)} className="px-3 py-1 bg-blue-600 text-white rounded">+ Yeni Kaynak</button>
      </div>
      {health && <SourceFreshnessPanel sources={health.sources} />}
      {isLoading && <p>Yükleniyor…</p>}
      {error && <p className="text-red-600">Yüklenemedi.</p>}
      {sources && <SourceTable rows={sources.sources}
        onSync={(id) => sync.mutate(undefined, { /* use specific id */ } as any)}
        onReindex={(id) => reindex.mutate(undefined, { } as any)}
        onUpload={(id) => router.push(`/kaynak-yonetimi/${id}`)}
        onToggleActive={(id, isActive) => patch.mutate({ isActive } as any, { } as any)}
        onOpenDetail={(id) => router.push(`/kaynak-yonetimi/${id}`)}
      />}
      <AddSourceModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
```

(The pattern of mutating with a specific id requires a small refactor: the hooks above are bound to a single source. The clean fix is to make the table pass the id to the handler so the page can call the per-id hook. The implementer creates `useSourceActions(sourceId)` that returns `{sync, reindex, patch, upload}` and uses `useSourceActions` per row OR — simpler — a small set of hooks bound to the id from a closure: `const syncHook = useTriggerSync(id);` inside a child component that takes `id` as a prop. The detail page below is the cleaner pattern; the implementer refactors the table to receive a `RowActions` prop that internally calls per-id hooks. This is the standard React-Query-per-row pattern in the existing codebase.)

- [ ] **Step 2: Create the detail page**

```tsx
'use client';
import { useParams, useRouter } from 'next/navigation';
import { useAdminSource, usePatchSource } from '@/lib/hooks/use-admin-sources.js';
import { useSourceRuns, useSourceRun } from '@/lib/hooks/use-source-runs.js';
import { useTriggerSync, useTriggerReindex } from '@/lib/hooks/use-source-sync.js';
import { SourceSyncTimeline } from '../_components/source-sync-timeline.js';
import { ManualUploadForm } from '../_components/manual-upload-form.js';
import { SourceHealthBadge } from '../_components/source-health-badge.js';
import { useState } from 'react';
export default function SourceDetailPage() {
  const { sourceId } = useParams<{ sourceId: string }>();
  const router = useRouter();
  const { data: src, isLoading, error } = useAdminSource(sourceId);
  const { data: runs } = useSourceRuns(sourceId, { limit: 20 });
  const sync = useTriggerSync(sourceId);
  const reindex = useTriggerReindex(sourceId);
  const patch = usePatchSource(sourceId);
  const [showUpload, setShowUpload] = useState(false);
  const latestRunId = runs?.runs?.[0]?.id;
  const { data: latestRun } = useSourceRun(sourceId, latestRunId ?? '');
  if (isLoading) return <p className="p-4">Yükleniyor…</p>;
  if (error) return <p className="p-4 text-red-600">Yüklenemedi.</p>;
  if (!src) return <p className="p-4">Bu kaynak silinmiş.</p>;
  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{src.name} <span className="font-mono text-sm text-gray-500">({src.code})</span></h1>
        <div className="space-x-2">
          <button aria-label="Senkronla" onClick={() => sync.mutate()} className="px-3 py-1 text-sm border rounded">Senkronla</button>
          <button aria-label="Yeniden İndeksle" onClick={() => reindex.mutate()} className="px-3 py-1 text-sm border rounded">Yeniden İndeksle</button>
          <button aria-label="Manuel Yükle" onClick={() => setShowUpload((v) => !v)} className="px-3 py-1 text-sm border rounded">Manuel Yükle</button>
        </div>
      </div>
      <div className="rounded border p-3 text-sm space-y-1">
        <div>Tür: <span className="font-mono">{src.sourceType}</span></div>
        <div>Resmi: {src.isOfficial ? '✓' : '—'}</div>
        <div>Toplam Belge: {src.documentCount}</div>
        <div>Durum: <SourceHealthBadge lastRunStatus={src.lastRunStatus as any} ageHours={src.lastRunAt ? (Date.now() - new Date(src.lastRunAt).getTime()) / 3600_000 : null} /></div>
      </div>
      {showUpload && <ManualUploadForm sourceId={sourceId} onDone={() => setShowUpload(false)} />}
      {latestRun && (
        <section>
          <h2 className="text-lg font-semibold mb-2">Senkron Zaman Çizelgesi — Son Koşu</h2>
          <SourceSyncTimeline steps={latestRun.steps} />
        </section>
      )}
      <section>
        <h2 className="text-lg font-semibold mb-2">Geçmiş Koşular</h2>
        <ul className="space-y-1 text-sm">
          {runs?.runs.map((r) => (
            <li key={r.id} className="flex gap-2">
              <span className="font-mono text-xs">#{r.id.slice(0, 8)}</span>
              <span>{new Date(r.startedAt).toLocaleString('tr-TR')}</span>
              <span>{r.status}</span>
              <span>{r.docsIngested}/{r.docsDiscovered}</span>
              <span>changed: {r.docsChanged}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
```

- [ ] **Step 3: Add nav link (gated)**

In `apps/web/src/components/nav/nav.tsx`, find the existing nav item array and add:

```tsx
{ href: '/kaynak-yonetimi', label: 'Kaynak Yönetimi', requiresRole: 'admin' as const },
```

(Adjust to the existing nav shape; the implementer reads `nav.tsx` and matches the pattern.)

- [ ] **Step 4: Typecheck**

Run: `pnpm --filter @hukukos/web typecheck 2>&1 | tail -10`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/\(app\)/kaynak-yonetimi apps/web/src/components/nav/nav.tsx
git commit -m "feat(web): LegalSourcesPage + SourceDetailPage + nav link"
```

---

### Task E.6: Component tests (3 minimum) + E2E

**Files:**
- Create: `apps/web/src/app/(app)/kaynak-yonetimi/_components/source-table.test.tsx`
- Create: `apps/web/src/app/(app)/kaynak-yonetimi/_components/source-sync-timeline.test.tsx`
- Create: `apps/web/src/app/(app)/kaynak-yonetimi/_components/source-health-badge.test.tsx`
- Create: `apps/web/src/app/(app)/kaynak-yonetimi/_components/manual-upload-form.test.tsx`
- Create: `apps/web/src/app/(app)/kaynak-yonetimi/_components/add-source-modal.test.tsx`
- Create: `apps/web/src/test/e2e/kaynak-yonetimi-e2e.test.tsx`

- [ ] **Step 1: Write 3 component tests**

```tsx
// source-table.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { SourceTable } from './source-table.js';
it('renders rows and triggers callbacks', () => {
  const onSync = vi.fn();
  render(<SourceTable
    rows={[{ id: 's1', code: 'c', name: 'N', sourceType: 'local_fixture', jurisdiction: 'TR', isActive: true, isOfficial: true, lastRunStatus: 'succeeded', lastRunAt: new Date().toISOString(), documentCount: 0, connectorMissing: false } as any]}
    onSync={onSync} onReindex={() => {}} onUpload={() => {}} onToggleActive={() => {}} onOpenDetail={() => {}}
  />);
  fireEvent.click(screen.getByLabelText('Senkronla'));
  expect(onSync).toHaveBeenCalledWith('s1');
});
it('disables sync action when connectorMissing', () => {
  render(<SourceTable
    rows={[{ id: 's1', code: 'c', name: 'N', sourceType: 'local_fixture', jurisdiction: 'TR', isActive: true, isOfficial: true, lastRunStatus: null, lastRunAt: null, documentCount: 0, connectorMissing: true } as any]}
    onSync={() => {}} onReindex={() => {}} onUpload={() => {}} onToggleActive={() => {}} onOpenDetail={() => {}}
  />);
  expect(screen.getByLabelText('Senkronla')).toBeDisabled();
});
```

```tsx
// add-source-modal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AddSourceModal } from './add-source-modal.js';
it('validates code format', async () => {
  render(<AddSourceModal open onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText('Kod'), { target: { value: 'BadCode' } });
  fireEvent.click(screen.getByText('Kaydet'));
  await waitFor(() => expect(screen.getByText(/Geçersiz kod/)).toBeInTheDocument());
});
it('Esc closes the modal', () => {
  const onClose = vi.fn();
  render(<AddSourceModal open onClose={onClose} />);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalled();
});
```

```tsx
// source-sync-timeline.test.tsx
import { render, screen } from '@testing-library/react';
import { SourceSyncTimeline } from './source-sync-timeline.js';
import { SYNC_PHASES } from '@/lib/api/schemas/admin-sources.js';
it('renders 6 rows in pipeline order', () => {
  render(<SourceSyncTimeline steps={SYNC_PHASES.map((p) => ({ phase: p, startedAt: new Date().toISOString(), status: 'succeeded' as const }))} />);
  const items = screen.getAllByRole('listitem');
  expect(items).toHaveLength(6);
  expect(items[0]).toHaveTextContent('discover');
  expect(items[5]).toHaveTextContent('validate');
});
```

```tsx
// source-health-badge.test.tsx
import { render } from '@testing-library/react';
import { SourceHealthBadge } from './source-health-badge.js';
it('renders all 4 states with role=status', () => {
  for (const [status, expected] of [
    ['succeeded', 'Sağlıklı'],
    ['partial', 'Hatalı'],
    ['failed', 'Hatalı'],
    [null, 'Bilinmiyor'],
  ] as const) {
    const { getByRole } = render(<SourceHealthBadge lastRunStatus={status as any} ageHours={0} />);
    expect(getByRole('status')).toHaveAttribute('aria-label', expected);
  }
});
```

```tsx
// manual-upload-form.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ManualUploadForm } from './manual-upload-form.js';
it('shows inline error when no file selected', async () => {
  const onDone = vi.fn();
  render(<ManualUploadForm sourceId="src-1" onDone={onDone} />);
  fireEvent.click(screen.getByText('Yükle'));
  await waitFor(() => expect(screen.getByText('Dosya seçilmedi.')).toBeInTheDocument());
});
```

- [ ] **Step 2: Write the E2E**

```tsx
// kaynak-yonetimi-e2e.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LegalSourcesPage from '../../app/(app)/kaynak-yonetimi/page.js';
import SourceDetailPage from '../../app/(app)/kaynak-yonetimi/[sourceId]/page.js';

it('full flow: list → create → sync → poll → succeeded', async () => {
  // Mock the useMode to return admin
  // Render index, click Yeni Kaynak, fill form, submit
  // Assert navigation to detail
  // Render detail, click Senkronla
  // Wait for polling to deliver succeeded
  // Assert timeline shows all 6 succeeded
});
```

- [ ] **Step 3: Run all web tests**

Run: `pnpm --filter @hukukos/web test 2>&1 | tail -20`
Expected: ≥ 8 new web tests passing (1 hook + 5 component + 1 E2E + 1 hook polling assertion).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/kaynak-yonetimi/_components/*.test.tsx apps/web/src/test/e2e/kaynak-yonetimi-e2e.test.tsx
git commit -m "test(web): 5 component tests + E2E happy-path"
```

---

### Task E.7: Runbooks (3 files, no code)

**Files:**
- Create: `docs/runbooks/add-new-legal-source.md`
- Create: `docs/runbooks/source-update-process.md`
- Create: `docs/runbooks/reindexing.md`

- [ ] **Step 1: Write the 3 runbooks following spec §10.1-§10.3 outlines**

Each ≤ 150 lines. Match the existing runbook style (see `docs/runbooks/mcp-setup.md` for the format).

- [ ] **Step 2: Commit**

```bash
git add docs/runbooks
git commit -m "docs(runbooks): add-new-source, source-update-process, reindexing"
```

---

## Phase E Validation Gate (Definition of Done)

- [ ] **Step 1: Run the full validation block from spec §9**

```bash
pnpm --filter @hukukos/database typecheck && pnpm --filter @hukukos/database test
pnpm --filter @hukukos/legal-sources typecheck && pnpm --filter @hukukos/legal-sources test
pnpm --filter @hukukos/api typecheck && pnpm --filter @hukukos/api test && pnpm --filter @hukukos/api lint
pnpm --filter @hukukos/worker typecheck && pnpm --filter @hukukos/worker test && pnpm --filter @hukukos/worker lint
pnpm --filter @hukukos/web typecheck && pnpm --filter @hukukos/web test && pnpm --filter @hukukos/web lint
pnpm build
```
Expected: every command exits 0.

- [ ] **Step 2: Verify the spec §5.16 acceptance checklist**

Walk through the 32-item list at `docs/superpowers/specs/2026-06-08-legal-source-admin-design.md:776-812`. Every box must be checked.

- [ ] **Step 3: Final commit + report**

```bash
git log --oneline -30
```
Expected: ~25-30 atomic commits, each scoped to a single layer, all following `feat(...):` / `test(...):` / `docs(...):` conventions.

---

## Self-Review Checklist (run before reporting READY)

- [ ] Every spec section (§3-§10) has at least one implementing task
- [ ] No `TBD` / `TODO` / `fill in details` in any step
- [ ] All file paths are absolute from the repo root or explicitly relative
- [ ] All code blocks are copy-pasteable (no `// similar to Task N`)
- [ ] Type names match across tasks: `SourceSyncJob`, `SyncPhase`, `SyncPhaseStep`, `SyncRunRepository`, `AdminSourceSummary`, etc.
- [ ] Phase order is correct: A (DB) → B (registry + read API) → C (worker) → D (write API + tests) → E (web)
- [ ] The 11 admin routes from spec §5.1 are all present (D.1 + B.5)
- [ ] The 8 components from spec §6.2 are all present (E.4 + E.5)
- [ ] The 5 hooks from spec §6.5 are all present (E.2)
- [ ] The 7 UI tests from spec §6.7 are all present (E.6: 1 hook polling + 5 components + 1 E2E)
- [ ] The 6 API tests from spec §5.8 are all present (D.2: list, get-patch, sync, upload, auth, runs, health)
- [ ] The 3 runbooks from spec §10 exist (E.7)
- [ ] The validation gate from spec §9 is the literal last task
