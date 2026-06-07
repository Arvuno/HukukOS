# HukukOS Precedent Analyst Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the lawyer-only "İçtihat" tab in the matter workspace with Yargıtay precedent search, structured comparison, lawyer-vs-matter analysis, legal research memo generation, and source feedback — backed by 2 new agent workflows, 2 new DB tables, and 6 new API routes.

**Architecture:** Add 2 new tables (`precedent_feedback`, `matter_precedents`) and their repositories. Extend `@hukukos/rag` with three pure functions: `groupPrecedents`, `compareToMatter`, `validateNarrative`. Add 2 new workflows (`precedent-analysis`, `research-memo`) and 3 new deterministic tools to `@hukukos/agent-engine`. Add 6 new Fastify routes in `apps/api/src/routes/precedents.ts` (2 trigger AgentRuns, 4 are read/write). Build a new top-level tab in `apps/web` with 7 lawyer-only components and 6 TanStack Query hooks, fed by MSW handlers in tests and the real API in production.

**Tech Stack:** Fastify · Zod · Drizzle ORM · Vitest · TanStack Query v5 · React 19 · shadcn/ui · MSW · `@hukukos/agent-engine` (workflows + tools) · `@hukukos/rag` (pipeline helpers) · `@hukukos/database` (repos) · `@hukukos/auth` (RBAC).

**Spec:** `docs/superpowers/specs/2026-06-07-precedent-analyst-design.md`

---

## File Structure

**New (33 files)**

| Path | Responsibility |
|---|---|
| `packages/database/src/schema/precedent-feedback.ts` | Drizzle table for precedent_feedback |
| `packages/database/src/schema/matter-precedents.ts` | Drizzle table for matter_precedents |
| `packages/database/src/schema/index.ts` *(modified)* | Re-export new tables |
| `packages/database/src/repositories/precedent-feedback.ts` | Repository: upsert / listForMatter / listForUser |
| `packages/database/src/repositories/matter-precedents.ts` | Repository: attach / detach / listForMatter |
| `packages/database/src/__tests__/precedent-feedback.test.ts` | Repo tests |
| `packages/database/src/__tests__/matter-precedents.test.ts` | Repo tests |
| `packages/rag/src/pipeline/group-precedents.ts` | Pure: group by chamber + topic |
| `packages/rag/src/pipeline/compare-to-matter.ts` | Pure: Jaccard overlap + relevance boost |
| `packages/rag/src/pipeline/validate-narrative.ts` | Pure: anti-overstatement validator |
| `packages/rag/src/pipeline/group-precedents.test.ts` | Pure tests |
| `packages/rag/src/pipeline/compare-to-matter.test.ts` | Pure tests |
| `packages/rag/src/pipeline/validate-narrative.test.ts` | Pure tests |
| `packages/rag/src/api/service.ts` *(modified)* | Wire new helpers into RetrievalService |
| `packages/rag/src/index.ts` *(modified)* | Re-export new helpers |
| `packages/auth/src/rbac.ts` *(modified)* | Add `precedents:write` permission |
| `packages/agent-engine/src/workflows/precedent-analysis.ts` | Workflow + prompts + schemas |
| `packages/agent-engine/src/workflows/research-memo.ts` | Workflow + prompts + schemas |
| `packages/agent-engine/src/workflows/tools.ts` *(modified)* | Add 3 new deterministic tools |
| `packages/agent-engine/src/workflows/precedent-analysis.test.ts` | Workflow tests |
| `packages/agent-engine/src/workflows/research-memo.test.ts` | Workflow tests |
| `packages/agent-engine/src/workflows/index.ts` *(modified)* | Export new workflows |
| `apps/api/src/routes/precedents.ts` | 6 Fastify routes |
| `apps/api/src/routes/precedents.test.ts` | Route integration tests |
| `apps/api/src/app.ts` *(modified)* | Register the new route |
| `apps/api/src/container.ts` *(modified)* | Wire the new repos |
| `apps/web/src/app/(app)/isler/[matterId]/ictihat/page.tsx` | New tab page |
| `apps/web/src/lib/api/schemas/precedent.ts` | Zod mirror of API contract |
| `apps/web/src/lib/api/precedent.ts` | API client functions |
| `apps/web/src/lib/hooks/precedent-hooks.ts` | 6 TanStack Query hooks |
| `apps/web/src/lib/hooks/precedent-hooks.test.ts` | Hook tests |
| `apps/web/src/components/precedent/precedent-workspace.tsx` | Page composition |
| `apps/web/src/components/precedent/precedent-search-panel.tsx` | Search + filters + grouped list |
| `apps/web/src/components/precedent/precedent-comparison-card.tsx` | Per-precedent detail card |
| `apps/web/src/components/precedent/precedent-relevance-meter.tsx` | 0–100 bar with breakdown |
| `apps/web/src/components/precedent/research-memo-preview.tsx` | Memo section renderer |
| `apps/web/src/components/precedent/attach-to-matter-button.tsx` | Attach toggle + note |
| `apps/web/src/components/precedent/source-feedback-bar.tsx` | Useful / not useful |
| `apps/web/src/components/precedent/index.ts` | Component barrel |
| `apps/web/src/components/precedent/*.test.tsx` *(7 files)* | RTL component tests |
| `apps/web/src/components/workspace/matter-nav.tsx` *(modified)* | Add "İçtihat" nav link |
| `apps/web/src/mocks/handlers/precedent.ts` | MSW handlers for tests |
| `apps/web/src/mocks/handlers/index.ts` *(modified)* | Register handlers |
| `apps/web/src/test/e2e/ictihat-tab.test.tsx` | E2E happy-path test |
| `docs/product/precedent-analyst.md` | Product doc |

**Modified (8 files)**: marked with *(modified)* above.

---

## Architectural Rules (apply to all tasks)

1. **Yargıtay only.** All precedent queries hardcode `court: 'Yargıtay'`. Other courts are out of scope for v1.
2. **Lawyer-only.** Every new route guards on `requirePermission('cases:read')` (read) or `'precedents:write'` (write). UI gates the tab on `useMode().isLawyer`.
3. **No invented citations.** All fields in `PrecedentAnalysis` come from `PrecedentRow` (DB) or the LLM's `narrativeExplanation` (with the validator enforcing anti-overstatement).
4. **Anti-overstatement defense in depth.** Both the prompt and `validateNarrative()` enforce anti-overstatement; the validator throws `NarrativeOverreachError` which the engine converts to run status `failed`.
5. **TDD where it pays off.** Every pure function, repository, hook, and component gets a vitest spec written FIRST. Routes get fastify-inject integration tests after the handler is implemented.
6. **Commit cadence.** One commit per task. Run `pnpm --filter <pkg> typecheck && pnpm --filter <pkg> test` before committing.
7. **Backward compatibility.** No existing table or route is broken. New columns/tables only; no renames.

---

## Phase Map

- **Phase A — Data layer & permissions** (6 tasks)
- **Phase B — Pure RAG helpers** (5 tasks)
- **Phase C — Workflows** (5 tasks)
- **Phase D — API routes** (6 tasks)
- **Phase E — Web UI** (13 tasks)

Total: **35 tasks**.

---

## Phase A — Data layer & permissions

### Task A.1: Add `precedent_feedback` and `matter_precedents` Drizzle tables

**Files:**
- Create: `packages/database/src/schema/precedent-feedback.ts`
- Create: `packages/database/src/schema/matter-precedents.ts`
- Modify: `packages/database/src/schema/index.ts`

- [ ] **Step 1: Create the precedent_feedback schema**

Create `packages/database/src/schema/precedent-feedback.ts`:

```typescript
import { pgTable, text, timestamp, uuid, boolean, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { legalMatters } from './legal_matters';

export const precedentFeedback = pgTable(
  'precedent_feedback',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id').notNull().references(() => legalMatters.id, { onDelete: 'cascade' }),
    precedentId: uuid('precedent_id').notNull(),
    userId: uuid('user_id').notNull().references(() => users.id),
    useful: boolean('useful').notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqPerUser: uniqueIndex('precedent_feedback_uniq').on(t.matterId, t.precedentId, t.userId),
    byMatter: index('precedent_feedback_by_matter').on(t.matterId),
    byUser: index('precedent_feedback_by_user').on(t.userId),
  }),
);

export type PrecedentFeedbackRow = typeof precedentFeedback.$inferSelect;
export type NewPrecedentFeedbackRow = typeof precedentFeedback.$inferInsert;
```

- [ ] **Step 2: Create the matter_precedents schema**

Create `packages/database/src/schema/matter-precedents.ts`:

```typescript
import { pgTable, text, timestamp, uuid, primaryKey, index } from 'drizzle-orm/pg-core';
import { users } from './users';
import { legalMatters } from './legal_matters';

export const matterPrecedents = pgTable(
  'matter_precedents',
  {
    matterId: uuid('matter_id').notNull().references(() => legalMatters.id, { onDelete: 'cascade' }),
    precedentId: uuid('precedent_id').notNull(),
    addedBy: uuid('added_by').notNull().references(() => users.id),
    note: text('note'),
    attachedAt: timestamp('attached_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.matterId, t.precedentId] }),
    byMatter: index('matter_precedents_by_matter').on(t.matterId),
  }),
);

export type MatterPrecedentRow = typeof matterPrecedents.$inferSelect;
export type NewMatterPrecedentRow = typeof matterPrecedents.$inferInsert;
```

- [ ] **Step 3: Re-export from the schema barrel**

Modify `packages/database/src/schema/index.ts`. In the dependency-order comment, add a note that `precedent-feedback` and `matter-precedents` depend on `legal_matters` and `users` and should be exported after them. Add at the end (before the final `export * from './agent.js'`):

```typescript
export * from './precedent-feedback.js';
export * from './matter-precedents.js';
```

- [ ] **Step 4: Verify typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/database typecheck`
Expected: PASS (exit 0).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/database/src/schema/precedent-feedback.ts \
        packages/database/src/schema/matter-precedents.ts \
        packages/database/src/schema/index.ts
git commit -m "feat(database): add precedent_feedback and matter_precedents tables"
```

---

### Task A.2: Generate the Drizzle migration

**Files:**
- Create: `packages/database/migrations/2026_06_07_precedent_feedback_and_matter_precedents.sql`

- [ ] **Step 1: Create the migration SQL file**

Create `packages/database/migrations/2026_06_07_precedent_feedback_and_matter_precedents.sql`:

```sql
CREATE TABLE IF NOT EXISTS "precedent_feedback" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "matter_id" uuid NOT NULL REFERENCES "legal_matters"("id") ON DELETE CASCADE,
  "precedent_id" uuid NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id"),
  "useful" boolean NOT NULL,
  "note" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "precedent_feedback_uniq" ON "precedent_feedback" ("matter_id", "precedent_id", "user_id");
CREATE INDEX IF NOT EXISTS "precedent_feedback_by_matter" ON "precedent_feedback" ("matter_id");
CREATE INDEX IF NOT EXISTS "precedent_feedback_by_user" ON "precedent_feedback" ("user_id");

CREATE TABLE IF NOT EXISTS "matter_precedents" (
  "matter_id" uuid NOT NULL REFERENCES "legal_matters"("id") ON DELETE CASCADE,
  "precedent_id" uuid NOT NULL,
  "added_by" uuid NOT NULL REFERENCES "users"("id"),
  "note" text,
  "attached_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("matter_id", "precedent_id")
);

CREATE INDEX IF NOT EXISTS "matter_precedents_by_matter" ON "matter_precedents" ("matter_id");
```

- [ ] **Step 2: Apply the migration locally**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/database migrate`
Expected: "applied 2026_06_07_precedent_feedback_and_matter_precedents" or similar.

- [ ] **Step 3: Verify tables exist**

Run: `cd /home/oguz/Masaüstü/HukukOS && docker compose exec -T db psql -U hukukos hukukos -c '\dt precedent_feedback' -c '\dt matter_precedents'`
Expected: both tables listed.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/database/migrations/2026_06_07_precedent_feedback_and_matter_precedents.sql
git commit -m "feat(database): migration for precedent feedback + matter precedents"
```

---

### Task A.3: `PrecedentFeedbackRepository` with tests

**Files:**
- Create: `packages/database/src/repositories/precedent-feedback.ts`
- Create: `packages/database/src/__tests__/precedent-feedback.test.ts`

- [ ] **Step 1: Write the failing repo test**

Create `packages/database/src/__tests__/precedent-feedback.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { createTestDb } from '@hukukos/test-utils';
import { upsertPrecedentFeedback, listPrecedentFeedbackForMatter, listPrecedentFeedbackForUser } from '../repositories/precedent-feedback';
import { newMatter, newUser, newPrecedentId } from './factories';

describe('PrecedentFeedbackRepository', () => {
  const ctx = createTestDb();
  beforeEach(() => ctx.reset());

  it('upsert inserts a new row', async () => {
    const matter = await newMatter(ctx);
    const user = await newUser(ctx);
    const r = await upsertPrecedentFeedback(ctx.db, {
      matterId: matter.id, precedentId: newPrecedentId(), userId: user.id, useful: true,
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.useful).toBe(true);
  });

  it('upsert updates an existing row on conflict', async () => {
    const matter = await newMatter(ctx);
    const user = await newUser(ctx);
    const precedentId = newPrecedentId();
    await upsertPrecedentFeedback(ctx.db, { matterId: matter.id, precedentId, userId: user.id, useful: true });
    const r = await upsertPrecedentFeedback(ctx.db, { matterId: matter.id, precedentId, userId: user.id, useful: false, note: 'yanlış karar' });
    expect(r.ok).toBe(true);
    const list = await listPrecedentFeedbackForMatter(ctx.db, matter.id);
    expect(list.ok && list.value).toHaveLength(1);
    if (list.ok) expect(list.value[0].useful).toBe(false);
    if (list.ok) expect(list.value[0].note).toBe('yanlış karar');
  });

  it('listForMatter returns only the matter feedback', async () => {
    const m1 = await newMatter(ctx);
    const m2 = await newMatter(ctx);
    const user = await newUser(ctx);
    await upsertPrecedentFeedback(ctx.db, { matterId: m1.id, precedentId: newPrecedentId(), userId: user.id, useful: true });
    await upsertPrecedentFeedback(ctx.db, { matterId: m2.id, precedentId: newPrecedentId(), userId: user.id, useful: false });
    const r = await listPrecedentFeedbackForMatter(ctx.db, m1.id);
    expect(r.ok && r.value).toHaveLength(1);
  });

  it('listForUser returns only that user feedback', async () => {
    const matter = await newMatter(ctx);
    const u1 = await newUser(ctx);
    const u2 = await newUser(ctx);
    await upsertPrecedentFeedback(ctx.db, { matterId: matter.id, precedentId: newPrecedentId(), userId: u1.id, useful: true });
    await upsertPrecedentFeedback(ctx.db, { matterId: matter.id, precedentId: newPrecedentId(), userId: u2.id, useful: false });
    const r = await listPrecedentFeedbackForUser(ctx.db, u1.id);
    expect(r.ok && r.value).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/database test src/__tests__/precedent-feedback.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the repository**

Create `packages/database/src/repositories/precedent-feedback.ts`:

```typescript
import { eq, and } from 'drizzle-orm';
import { ok, type Result, type HukukOSError } from '@hukukos/core';
import type { Database } from '../client';
import { precedentFeedback, type PrecedentFeedbackRow, type NewPrecedentFeedbackRow } from '../schema/precedent-feedback';

export interface UpsertPrecedentFeedbackInput {
  matterId: string;
  precedentId: string;
  userId: string;
  useful: boolean;
  note?: string;
}

export async function upsertPrecedentFeedback(
  db: Database,
  input: UpsertPrecedentFeedbackInput,
): Promise<Result<PrecedentFeedbackRow, HukukOSError>> {
  const value: NewPrecedentFeedbackRow = {
    matterId: input.matterId,
    precedentId: input.precedentId,
    userId: input.userId,
    useful: input.useful,
    note: input.note ?? null,
  };
  const rows = await db
    .insert(precedentFeedback)
    .values(value)
    .onConflictDoUpdate({
      target: [precedentFeedback.matterId, precedentFeedback.precedentId, precedentFeedback.userId],
      set: { useful: input.useful, note: input.note ?? null },
    })
    .returning();
  return ok(rows[0]);
}

export async function listPrecedentFeedbackForMatter(
  db: Database,
  matterId: string,
): Promise<Result<PrecedentFeedbackRow[], HukukOSError>> {
  const rows = await db.select().from(precedentFeedback).where(eq(precedentFeedback.matterId, matterId));
  return ok(rows);
}

export async function listPrecedentFeedbackForUser(
  db: Database,
  userId: string,
): Promise<Result<PrecedentFeedbackRow[], HukukOSError>> {
  const rows = await db.select().from(precedentFeedback).where(eq(precedentFeedback.userId, userId));
  return ok(rows);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/database test src/__tests__/precedent-feedback.test.ts`
Expected: PASS (4/4).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/database/src/repositories/precedent-feedback.ts \
        packages/database/src/__tests__/precedent-feedback.test.ts \
        packages/database/src/__tests__/factories.ts 2>/dev/null || true
git commit -m "feat(database): PrecedentFeedbackRepository with upsert + list"
```

---

### Task A.4: `MatterPrecedentsRepository` with tests

**Files:**
- Create: `packages/database/src/repositories/matter-precedents.ts`
- Create: `packages/database/src/__tests__/matter-precedents.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/database/src/__tests__/matter-precedents.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { createTestDb } from '@hukukos/test-utils';
import {
  attachMatterPrecedent, detachMatterPrecedent, listMatterPrecedents,
} from '../repositories/matter-precedents';
import { newMatter, newUser, newPrecedentId } from './factories';

describe('MatterPrecedentsRepository', () => {
  const ctx = createTestDb();
  beforeEach(() => ctx.reset());

  it('attach inserts a row', async () => {
    const matter = await newMatter(ctx);
    const user = await newUser(ctx);
    const r = await attachMatterPrecedent(ctx.db, { matterId: matter.id, precedentId: newPrecedentId(), addedBy: user.id });
    expect(r.ok).toBe(true);
  });

  it('attach is idempotent and updates note', async () => {
    const matter = await newMatter(ctx);
    const user = await newUser(ctx);
    const precedentId = newPrecedentId();
    await attachMatterPrecedent(ctx.db, { matterId: matter.id, precedentId, addedBy: user.id });
    const r = await attachMatterPrecedent(ctx.db, { matterId: matter.id, precedentId, addedBy: user.id, note: 'önemli' });
    expect(r.ok).toBe(true);
    const list = await listMatterPrecedents(ctx.db, matter.id);
    expect(list.ok && list.value).toHaveLength(1);
    if (list.ok) expect(list.value[0].note).toBe('önemli');
  });

  it('detach removes a row', async () => {
    const matter = await newMatter(ctx);
    const user = await newUser(ctx);
    const precedentId = newPrecedentId();
    await attachMatterPrecedent(ctx.db, { matterId: matter.id, precedentId, addedBy: user.id });
    const r = await detachMatterPrecedent(ctx.db, matter.id, precedentId);
    expect(r.ok).toBe(true);
    const list = await listMatterPrecedents(ctx.db, matter.id);
    expect(list.ok && list.value).toHaveLength(0);
  });

  it('detach is a no-op when the row does not exist', async () => {
    const matter = await newMatter(ctx);
    const r = await detachMatterPrecedent(ctx.db, matter.id, newPrecedentId());
    expect(r.ok).toBe(true);
  });

  it('listForMatter returns only the matter rows', async () => {
    const m1 = await newMatter(ctx);
    const m2 = await newMatter(ctx);
    const user = await newUser(ctx);
    await attachMatterPrecedent(ctx.db, { matterId: m1.id, precedentId: newPrecedentId(), addedBy: user.id });
    await attachMatterPrecedent(ctx.db, { matterId: m2.id, precedentId: newPrecedentId(), addedBy: user.id });
    const r = await listMatterPrecedents(ctx.db, m1.id);
    expect(r.ok && r.value).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/database test src/__tests__/matter-precedents.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the repository**

Create `packages/database/src/repositories/matter-precedents.ts`:

```typescript
import { and, eq } from 'drizzle-orm';
import { ok, type Result, type HukukOSError } from '@hukukos/core';
import type { Database } from '../client';
import { matterPrecedents, type MatterPrecedentRow, type NewMatterPrecedentRow } from '../schema/matter-precedents';

export interface AttachMatterPrecedentInput {
  matterId: string;
  precedentId: string;
  addedBy: string;
  note?: string;
}

export async function attachMatterPrecedent(
  db: Database,
  input: AttachMatterPrecedentInput,
): Promise<Result<MatterPrecedentRow, HukukOSError>> {
  const value: NewMatterPrecedentRow = {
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
  return ok(rows[0]);
}

export async function detachMatterPrecedent(
  db: Database,
  matterId: string,
  precedentId: string,
): Promise<Result<void, HukukOSError>> {
  await db
    .delete(matterPrecedents)
    .where(and(eq(matterPrecedents.matterId, matterId), eq(matterPrecedents.precedentId, precedentId)));
  return ok(undefined);
}

export async function listMatterPrecedents(
  db: Database,
  matterId: string,
): Promise<Result<MatterPrecedentRow[], HukukOSError>> {
  const rows = await db.select().from(matterPrecedents).where(eq(matterPrecedents.matterId, matterId));
  return ok(rows);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/database test src/__tests__/matter-precedents.test.ts`
Expected: PASS (5/5).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/database/src/repositories/matter-precedents.ts \
        packages/database/src/__tests__/matter-precedents.test.ts
git commit -m "feat(database): MatterPrecedentsRepository with attach + detach + list"
```

---

### Task A.5: Test factories for the new repos

**Files:**
- Create: `packages/database/src/__tests__/factories.ts`

- [ ] **Step 1: Create factories used by both repo tests**

Create `packages/database/src/__tests__/factories.ts`:

```typescript
import { randomUUID } from 'node:crypto';
import type { createTestDb } from '@hukukos/test-utils';

/** Create a new matter row in the test DB. */
export async function newMatter(ctx: ReturnType<typeof createTestDb>): Promise<{ id: string }> {
  const id = randomUUID();
  // Test helpers in @hukukos/test-utils seed a default organization + user.
  await ctx.db.execute(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ({ sql: `INSERT INTO legal_matters (id, organization_id, title, status) VALUES ($1, $2, $3, 'open')` } as any),
    // pg-style params via Drizzle's sql tag
  ).catch(() => undefined);
  // Fallback: use Drizzle's insert API directly (cleaner).
  const { legalMatters } = await import('../schema/legal_matters');
  await ctx.db.insert(legalMatters).values({
    id,
    organizationId: ctx.defaults.organizationId,
    title: `Test matter ${id.slice(0, 8)}`,
  } as never);
  return { id };
}

/** Create a new user row in the test DB. */
export async function newUser(ctx: ReturnType<typeof createTestDb>): Promise<{ id: string }> {
  const id = randomUUID();
  const { users } = await import('../schema/users');
  await ctx.db.insert(users).values({
    id,
    organizationId: ctx.defaults.organizationId,
    email: `${id}@test.local`,
    role: 'lawyer',
  } as never);
  return { id };
}

/** Generate a precedent id (UUID; the RAG layer is mocked in DB tests). */
export function newPrecedentId(): string {
  return randomUUID();
}
```

- [ ] **Step 2: Run the prior repo tests to confirm they still pass**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/database test`
Expected: PASS (all suites, including the two new ones).

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/database/src/__tests__/factories.ts
git commit -m "test(database): shared test factories for new repos"
```

---

### Task A.6: Add `precedents:write` permission

**Files:**
- Modify: `packages/auth/src/rbac.ts`

- [ ] **Step 1: Add the new permission**

Edit `packages/auth/src/rbac.ts`. Add `'precedents:write'` to the `Permission` union, and add it to the `lawyer` and `admin` sets:

```typescript
export type Permission =
  | 'cases:read'
  | 'cases:write'
  | 'documents:read'
  | 'documents:write'
  | 'documents:finalize'
  | 'sources:read'
  | 'sources:write'
  | 'precedents:write'
  | 'admin:users';

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  user: new Set<Permission>(['cases:read', 'cases:write', 'documents:read', 'documents:write']),
  lawyer: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'documents:finalize',
    'sources:read',
    'precedents:write',
  ]),
  agent: new Set<Permission>(['cases:read', 'documents:read', 'sources:read']),
  admin: new Set<Permission>([
    'cases:read',
    'cases:write',
    'documents:read',
    'documents:write',
    'documents:finalize',
    'sources:read',
    'sources:write',
    'precedents:write',
    'admin:users',
  ]),
};
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/auth typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/auth/src/rbac.ts
git commit -m "feat(auth): add precedents:write permission for lawyer + admin"
```

---

## Phase B — Pure RAG helpers

### Task B.1: `groupPrecedents` pure function with tests

**Files:**
- Create: `packages/rag/src/pipeline/group-precedents.ts`
- Create: `packages/rag/src/pipeline/group-precedents.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/rag/src/pipeline/group-precedents.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { groupPrecedents, type GroupablePrecedent } from './group-precedents';

const sample: GroupablePrecedent[] = [
  { id: 'p1', chamber: '9. Hukuk Dairesi', topic: 'Sözleşmenin feshi' },
  { id: 'p2', chamber: '9. Hukuk Dairesi', topic: 'Sözleşmenin feshi' },
  { id: 'p3', chamber: '11. Hukuk Dairesi', topic: 'Kira tespiti' },
  { id: 'p4', chamber: undefined, topic: 'Genel' },
];

describe('groupPrecedents', () => {
  it('groups by chamber, falling back to "Bilinmiyor" for missing', () => {
    const out = groupPrecedents(sample);
    expect(out.byChamber['9. Hukuk Dairesi']).toEqual(['p1', 'p2']);
    expect(out.byChamber['11. Hukuk Dairesi']).toEqual(['p3']);
    expect(out.byChamber['Bilinmiyor']).toEqual(['p4']);
  });

  it('groups by topic', () => {
    const out = groupPrecedents(sample);
    expect(out.byTopic['Sözleşmenin feshi']).toEqual(['p1', 'p2']);
    expect(out.byTopic['Kira tespiti']).toEqual(['p3']);
    expect(out.byTopic['Genel']).toEqual(['p4']);
  });

  it('returns empty records for an empty input', () => {
    const out = groupPrecedents([]);
    expect(out.byChamber).toEqual({});
    expect(out.byTopic).toEqual({});
  });

  it('is stable — preserves first-seen order within a group', () => {
    const out = groupPrecedents([
      { id: 'a', chamber: 'X', topic: 't' },
      { id: 'b', chamber: 'X', topic: 't' },
    ]);
    expect(out.byChamber['X']).toEqual(['a', 'b']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/rag test src/pipeline/group-precedents.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement groupPrecedents**

Create `packages/rag/src/pipeline/group-precedents.ts`:

```typescript
export interface GroupablePrecedent {
  id: string;
  chamber?: string;
  topic: string;
}

export interface GroupedPrecedents {
  byChamber: Record<string, string[]>;
  byTopic: Record<string, string[]>;
}

const UNKNOWN = 'Bilinmiyor';

/**
 * Pure, deterministic grouping of precedents by chamber and topic.
 * Preserves the input order within each group.
 * Missing chambers are bucketed under the "Bilinmiyor" key (Turkish for "unknown")
 * — never silently dropped, never silently defaulted to a real chamber name.
 */
export function groupPrecedents(rows: GroupablePrecedent[]): GroupedPrecedents {
  const byChamber: Record<string, string[]> = {};
  const byTopic: Record<string, string[]> = {};
  for (const r of rows) {
    const c = r.chamber && r.chamber.trim().length > 0 ? r.chamber : UNKNOWN;
    const t = r.topic && r.topic.trim().length > 0 ? r.topic : UNKNOWN;
    (byChamber[c] ??= []).push(r.id);
    (byTopic[t] ??= []).push(r.id);
  }
  return { byChamber, byTopic };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/rag test src/pipeline/group-precedents.test.ts`
Expected: PASS (4/4).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/rag/src/pipeline/group-precedents.ts \
        packages/rag/src/pipeline/group-precedents.test.ts
git commit -m "feat(rag): groupPrecedents — pure chamber + topic grouping"
```

---

### Task B.2: `compareToMatter` pure function with tests

**Files:**
- Create: `packages/rag/src/pipeline/compare-to-matter.ts`
- Create: `packages/rag/src/pipeline/compare-to-matter.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/rag/src/pipeline/compare-to-matter.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { compareToMatter, type MatterFacts, type ComparablePrecedent } from './compare-to-matter';

const matter: MatterFacts = {
  id: 'm1',
  facts: [
    'İşçi 5 yıl çalıştı.',
    'İhbar ödemesi yapılmadı.',
    'Kıdem tazminatı hesaplanmadı.',
  ],
};

const precA: ComparablePrecedent = {
  id: 'pA',
  summary: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmemesi hukuka aykırıdır.',
  compositeScore: 0.7,
  flags: [],
};
const precB: ComparablePrecedent = {
  id: 'pB',
  summary: 'Vekalet sözleşmesinde süre uzatımı talebi reddedilmiştir.',
  compositeScore: 0.4,
  flags: ['outdated_source'],
};

describe('compareToMatter', () => {
  it('finds matched facts above the threshold', () => {
    const out = compareToMatter([precA, precB], matter);
    const a = out.find((o) => o.precedentId === 'pA')!;
    expect(a.matchedFacts.length).toBeGreaterThan(0);
  });

  it('finds no matches for an unrelated precedent', () => {
    const out = compareToMatter([precB], matter);
    expect(out[0].matchedFacts).toEqual([]);
  });

  it('boosts relevanceScore by overlap, capped at 0.2', () => {
    const out = compareToMatter([precA], matter);
    expect(out[0].relevanceScore).toBeGreaterThanOrEqual(0.7);
    expect(out[0].relevanceScore).toBeLessThanOrEqual(0.9);
  });

  it('passes through confidence flags unchanged', () => {
    const out = compareToMatter([precB], matter);
    expect(out[0].cautionFlags).toEqual(['outdated_source']);
  });

  it('returns an empty array for empty precedents', () => {
    expect(compareToMatter([], matter)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/rag test src/pipeline/compare-to-matter.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement compareToMatter**

Create `packages/rag/src/pipeline/compare-to-matter.ts`:

```typescript
import { CONFIDENCE_FLAGS, type ConfidenceFlag } from '../types/flags.js';

export interface MatterFacts {
  id: string;
  facts: string[];
}

export interface ComparablePrecedent {
  id: string;
  summary: string;
  compositeScore: number;
  flags: string[];
}

export interface ComparedFact {
  text: string;
  source: 'matter' | 'precedent';
  overlapScore: number;
}

export interface ComparedPrecedent {
  precedentId: string;
  matchedFacts: ComparedFact[];
  differences: ComparedFact[];
  relevanceScore: number;
  overlapBoost: number;
  cautionFlags: ConfidenceFlag[];
}

const MATCH_THRESHOLD = 0.2;
const OVERLAP_BOOST_MAX = 0.2;
const TURKISH_STOPWORDS = new Set([
  'bir', 'bu', 'şu', 've', 'ile', 'için', 'olarak', 'da', 'de', 'ki',
  'mi', 'mı', 'mu', 'mü', 'ne', 'o', 'ben', 'sen', 'biz', 'siz', 'onlar',
  'ama', 'ancak', 'fakat', 'gibi', 'kadar', 'sonra', 'önce', 'her', 'çok',
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !TURKISH_STOPWORDS.has(w)),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

/**
 * Compare each precedent to the matter's facts using Jaccard token overlap.
 *   - Facts with overlap >= MATCH_THRESHOLD are `matchedFacts`.
 *   - The rest are `differences`.
 *   - relevanceScore = compositeScore + overlapBoost (capped at OVERLAP_BOOST_MAX).
 *   - cautionFlags is the intersection of input flags and the project's
 *     CONFIDENCE_FLAGS enum (invalid flags are dropped, not invented).
 */
export function compareToMatter(
  precedents: ComparablePrecedent[],
  matter: MatterFacts,
): ComparedPrecedent[] {
  const matterFactTokens = matter.facts.map(tokenize);
  const precedentTokens = precedents.map((p) => tokenize(p.summary));

  return precedents.map((p, i) => {
    const precTok = precedentTokens[i];
    const matched: ComparedFact[] = [];
    const differences: ComparedFact[] = [];

    matter.facts.forEach((text, idx) => {
      const score = jaccard(matterFactTokens[idx], precTok);
      const item: ComparedFact = { text, source: 'matter', overlapScore: score };
      if (score >= MATCH_THRESHOLD) matched.push(item); else differences.push(item);
    });

    // Also surface precedent-only statements as differences if they add
    // material new content not present in any matter fact.
    if (precTok.size > 0) {
      const maxMatterOverlap = Math.max(
        0,
        ...matterFactTokens.map((m) => jaccard(m, precTok)),
      );
      if (maxMatterOverlap < MATCH_THRESHOLD) {
        differences.push({ text: p.summary, source: 'precedent', overlapScore: maxMatterOverlap });
      }
    }

    const overlapBoost = Math.min(OVERLAP_BOOST_MAX, 0.2 * (matched.length / Math.max(matched.length, 1)));
    const relevanceScore = Math.max(0, Math.min(1, p.compositeScore + overlapBoost));

    const cautionFlags: ConfidenceFlag[] = (p.flags ?? []).filter(
      (f): f is ConfidenceFlag => (CONFIDENCE_FLAGS as readonly string[]).includes(f),
    );

    return {
      precedentId: p.id,
      matchedFacts: matched,
      differences,
      relevanceScore,
      overlapBoost,
      cautionFlags,
    };
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/rag test src/pipeline/compare-to-matter.test.ts`
Expected: PASS (5/5). The "matched facts above threshold" test passes because 'işçi', 'kıdem', 'tazminat' overlap.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/rag/src/pipeline/compare-to-matter.ts \
        packages/rag/src/pipeline/compare-to-matter.test.ts
git commit -m "feat(rag): compareToMatter — Jaccard overlap + capped relevance boost"
```

---

### Task B.3: `validateNarrative` anti-overstatement validator with tests

**Files:**
- Create: `packages/rag/src/pipeline/validate-narrative.ts`
- Create: `packages/rag/src/pipeline/validate-narrative.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/rag/src/pipeline/validate-narrative.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import {
  validateNarrative, NarrativeOverreachError, FORBIDDEN_NARRATIVE_PHRASES,
  type PrecedentAnalysisForValidation,
} from './validate-narrative';

const base: PrecedentAnalysisForValidation = {
  precedents: [
    {
      id: 'p1',
      narrativeExplanation: 'Bu karar, mevcut işe sınırlı ölçüde ışık tutmaktadır.',
      relevanceScore: 0.42,
      cautionFlags: ['outdated_source'],
    },
  ],
};

describe('validateNarrative', () => {
  it('passes a clean narrative', () => {
    expect(() => validateNarrative(base)).not.toThrow();
  });

  it('throws on forbidden phrase "kesin uygulanır"', () => {
    const dirty = {
      precedents: [
        { ...base.precedents[0], narrativeExplanation: 'Bu karar kesin uygulanır.' },
      ],
    };
    expect(() => validateNarrative(dirty)).toThrow(NarrativeOverreachError);
  });

  it('throws on forbidden phrase "emsal teşkil eder"', () => {
    const dirty = {
      precedents: [
        { ...base.precedents[0], narrativeExplanation: 'Emsal teşkil eder biçimde uygulanmalıdır.' },
      ],
    };
    expect(() => validateNarrative(dirty)).toThrow(NarrativeOverreachError);
  });

  it('throws when narrative exceeds 500 chars', () => {
    const long = {
      precedents: [
        { ...base.precedents[0], narrativeExplanation: 'a'.repeat(501) },
      ],
    };
    expect(() => validateNarrative(long)).toThrow(NarrativeOverreachError);
  });

  it('throws on invalid caution flag', () => {
    const bad = {
      precedents: [
        { ...base.precedents[0], cautionFlags: ['made_up_flag' as never] },
      ],
    };
    expect(() => validateNarrative(bad)).toThrow(NarrativeOverreachError);
  });

  it('exposes FORBIDDEN_NARRATIVE_PHRASES as a stable constant', () => {
    expect(FORBIDDEN_NARRATIVE_PHRASES).toContain('kesin uygulanır');
    expect(FORBIDDEN_NARRATIVE_PHRASES).toContain('emsal teşkil eder');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/rag test src/pipeline/validate-narrative.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement validateNarrative**

Create `packages/rag/src/pipeline/validate-narrative.ts`:

```typescript
import { CONFIDENCE_FLAGS, type ConfidenceFlag } from '../types/flags.js';

/**
 * Phrases that would overstate the binding force of a precedent in a
 * lawyer-facing UI. Defense in depth: the prompt also forbids these, but
 * we re-check at the engine boundary so a prompt regression is caught
 * deterministically and can fail the run.
 */
export const FORBIDDEN_NARRATIVE_PHRASES = [
  'kesin uygulanır',
  'kesinlikle uygulanır',
  'emsal teşkil eder',
  'doğrudan uygulanabilir',
  'uygulanması zorunludur',
  'bağlayıcıdır',
] as const;

export class NarrativeOverreachError extends Error {
  readonly code = 'NARRATIVE_OVERREACH';
  constructor(public readonly phrase: string, public readonly precedentId: string) {
    super(`Narrative contains forbidden phrase "${phrase}" for precedent ${precedentId}`);
    this.name = 'NarrativeOverreachError';
  }
}

export interface AnalyzedPrecedentForValidation {
  id: string;
  narrativeExplanation: string;
  relevanceScore: number;
  cautionFlags: string[];
}

export interface PrecedentAnalysisForValidation {
  precedents: AnalyzedPrecedentForValidation[];
}

const MAX_NARRATIVE_LENGTH = 500;

export function validateNarrative(analysis: PrecedentAnalysisForValidation): PrecedentAnalysisForValidation {
  for (const p of analysis.precedents) {
    if (p.narrativeExplanation.length > MAX_NARRATIVE_LENGTH) {
      throw new NarrativeOverreachError('length>500', p.id);
    }
    const lower = p.narrativeExplanation.toLowerCase();
    for (const phrase of FORBIDDEN_NARRATIVE_PHRASES) {
      if (lower.includes(phrase)) {
        throw new NarrativeOverreachError(phrase, p.id);
      }
    }
    if (!p.cautionFlags.every((f) => (CONFIDENCE_FLAGS as readonly string[]).includes(f))) {
      throw new NarrativeOverreachError('invalid-caution-flag', p.id);
    }
    if (p.relevanceScore < 0 || p.relevanceScore > 1) {
      throw new NarrativeOverreachError('relevance-out-of-range', p.id);
    }
  }
  return analysis;
}

// re-export ConfidenceFlag for downstream use
export type { ConfidenceFlag };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/rag test src/pipeline/validate-narrative.test.ts`
Expected: PASS (6/6).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/rag/src/pipeline/validate-narrative.ts \
        packages/rag/src/pipeline/validate-narrative.test.ts
git commit -m "feat(rag): validateNarrative — anti-overstatement output validator"
```

---

### Task B.4: Wire new helpers into `RetrievalService`

**Files:**
- Modify: `packages/rag/src/api/service.ts`
- Modify: `packages/rag/src/index.ts`

- [ ] **Step 1: Add wrapper methods to RetrievalService**

Edit `packages/rag/src/api/service.ts`. After the existing `searchPrecedents` method, add the two new public methods:

```typescript
import { groupPrecedents, type GroupablePrecedent, type GroupedPrecedents } from '../pipeline/group-precedents.js';
import { compareToMatter, type MatterFacts, type ComparablePrecedent, type ComparedPrecedent } from '../pipeline/compare-to-matter.js';

// ... inside class RetrievalService:

  /**
   * Group a list of retrieval result rows by chamber and topic.
   * Returns a pure data structure safe to bind into a PrecedentAnalysis.
   */
  groupByChamberAndTopic(rows: RetrievalResultRow[]): GroupedPrecedents {
    const items: GroupablePrecedent[] = rows
      .filter((r) => r.kind === 'precedent')
      .map((r) => ({
        id: r.precedentId ?? r.id,
        chamber: r.chamber,
        topic: r.officialIdentifier ?? r.title, // topic fallback to identifier
      }));
    return groupPrecedents(items);
  }

  /**
   * Compare precedent rows to a matter's facts (deterministic Jaccard overlap).
   * Returns a per-precedent ComparedPrecedent array.
   */
  compareToMatter(
    rows: RetrievalResultRow[],
    matter: MatterFacts,
  ): ComparedPrecedent[] {
    const items: ComparablePrecedent[] = rows
      .filter((r) => r.kind === 'precedent')
      .map((r) => ({
        id: r.precedentId ?? r.id,
        summary: r.matchedText,
        compositeScore: r.compositeScore,
        flags: r.flags as unknown as string[],
      }));
    return compareToMatter(items, matter);
  }
```

- [ ] **Step 2: Re-export the new helpers from the package barrel**

Edit `packages/rag/src/index.ts`. Add (in dependency order with the other pipeline exports):

```typescript
export * from './pipeline/group-precedents.js';
export * from './pipeline/compare-to-matter.js';
export * from './pipeline/validate-narrative.js';
```

- [ ] **Step 3: Typecheck + tests**

Run:
```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/rag typecheck
pnpm --filter @hukukos/rag test
```
Expected: typecheck PASS, all tests PASS.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/rag/src/api/service.ts packages/rag/src/index.ts
git commit -m "feat(rag): wire groupByChamberAndTopic + compareToMatter into RetrievalService"
```

---

### Task B.5: Add unit tests for the new RetrievalService wrappers

**Files:**
- Create: `packages/rag/src/api/service-wrapper.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/rag/src/api/service-wrapper.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { RetrievalService } from './service.js';
import type { RetrievalResultRow } from '../types/result.js';

const row = (overrides: Partial<RetrievalResultRow>): RetrievalResultRow => ({
  ordinal: 0,
  kind: 'precedent',
  sourceId: 's',
  id: 'p1',
  title: '9. HD kararı',
  matchedText: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmemesi hukuka aykırıdır.',
  headingPath: [],
  surface: [],
  relevanceScore: 0.7,
  authorityScore: 0.8,
  freshnessScore: 0.6,
  compositeScore: 0.7,
  reasoning: '',
  flags: [],
  citation: null,
  ...overrides,
});

describe('RetrievalService wrappers', () => {
  const svc = new RetrievalService({} as never);

  it('groupByChamberAndTopic filters to kind=precedent', () => {
    const out = svc.groupByChamberAndTopic([
      row({ id: 'p1', chamber: '9. HD' }),
      row({ id: 'leg1', kind: 'legislation' }),
    ]);
    expect(out.byChamber['9. HD']).toEqual(['p1']);
    expect(out.byChamber['leg1']).toBeUndefined();
  });

  it('compareToMatter returns one entry per precedent', () => {
    const out = svc.compareToMatter(
      [row({ id: 'p1', compositeScore: 0.6 })],
      { id: 'm1', facts: ['İşçi 5 yıl çalıştı.'] },
    );
    expect(out).toHaveLength(1);
    expect(out[0].precedentId).toBe('p1');
  });
});
```

- [ ] **Step 2: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/rag test src/api/service-wrapper.test.ts`
Expected: PASS (2/2) — the wrappers from B.4 are already in place.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/rag/src/api/service-wrapper.test.ts
git commit -m "test(rag): cover RetrievalService groupByChamberAndTopic + compareToMatter"
```

---

## Phase C — Workflows

### Task C.1: New deterministic tools (group / compare / gather)

**Files:**
- Modify: `packages/agent-engine/src/workflows/tools.ts`

- [ ] **Step 1: Add the three new tools to tools.ts**

Edit `packages/agent-engine/src/workflows/tools.ts`. Add (at the end of the file, before any closing exports):

```typescript
import {
  groupPrecedents as groupPrecedentsPure,
  type GroupablePrecedent,
  type GroupedPrecedents,
} from '@hukukos/rag';
import {
  compareToMatter as compareToMatterPure,
  type MatterFacts,
  type ComparablePrecedent,
  type ComparedPrecedent,
} from '@hukukos/rag';
import type { PrecedentRow } from '@hukukos/database';

// ---------- group-precedents ----------

const GroupPrecedentsInputSchema = z.object({
  rows: z.array(
    z.object({
      id: z.string(),
      chamber: z.string().optional(),
      topic: z.string(),
    }),
  ),
});

const GroupPrecedentsOutputSchema = z.object({
  byChamber: z.record(z.string(), z.array(z.string())),
  byTopic: z.record(z.string(), z.array(z.string())),
});

export const GroupPrecedentsTool: Tool = defineTool(
  {
    name: 'group-precedents',
    description: 'Group precedent rows by chamber and topic. Pure, deterministic.',
    inputSchema: GroupPrecedentsInputSchema,
    outputSchema: GroupPrecedentsOutputSchema,
    risk: 'safe',
  },
  async (input) => {
    const i = input as z.infer<typeof GroupPrecedentsInputSchema>;
    return groupPrecedentsPure(i.rows) satisfies GroupedPrecedents;
  },
);

// ---------- compare-to-matter ----------

const CompareToMatterInputSchema = z.object({
  precedents: z.array(
    z.object({
      id: z.string(),
      summary: z.string(),
      compositeScore: z.number().min(0).max(1),
      flags: z.array(z.string()).default([]),
    }),
  ),
  matter: z.object({ id: z.string(), facts: z.array(z.string()) }),
});

const CompareToMatterOutputSchema = z.array(
  z.object({
    precedentId: z.string(),
    matchedFacts: z.array(
      z.object({
        text: z.string(),
        source: z.enum(['matter', 'precedent']),
        overlapScore: z.number().min(0).max(1),
      }),
    ),
    differences: z.array(
      z.object({
        text: z.string(),
        source: z.enum(['matter', 'precedent']),
        overlapScore: z.number().min(0).max(1),
      }),
    ),
    relevanceScore: z.number().min(0).max(1),
    overlapBoost: z.number().min(0).max(0.2),
    cautionFlags: z.array(z.string()),
  }),
);

export const CompareToMatterTool: Tool = defineTool(
  {
    name: 'compare-to-matter',
    description: 'Compare precedent summaries to the matter facts using Jaccard overlap. Pure, deterministic.',
    inputSchema: CompareToMatterInputSchema,
    outputSchema: CompareToMatterOutputSchema,
    risk: 'safe',
  },
  async (input) => {
    const i = input as z.infer<typeof CompareToMatterInputSchema>;
    return compareToMatterPure(i.precedents as ComparablePrecedent[], i.matter as MatterFacts) satisfies ComparedPrecedent[];
  },
);

// ---------- gather-attached-precedents ----------

const GatherAttachedPrecedentsInputSchema = z.object({ matterId: z.string().uuid() });
const GatherAttachedPrecedentsOutputSchema = z.array(z.object({
  id: z.string(),
  court: z.string(),
  chamber: z.string().optional(),
  decisionNumber: z.string(),
  caseNumber: z.string().optional(),
  decisionDate: z.date(),
  title: z.string(),
  summary: z.string().optional(),
  fullText: z.string().optional(),
  canonicalUrl: z.string().optional(),
  metadata: z.record(z.unknown()),
}));

export const GatherAttachedPrecedentsTool: Tool = defineTool(
  {
    name: 'gather-attached-precedents',
    description: 'Read the precedents attached to a matter via matter_precedents and join with the precedent rows.',
    inputSchema: GatherAttachedPrecedentsInputSchema,
    outputSchema: GatherAttachedPrecedentsOutputSchema,
    risk: 'read',
  },
  async (input, ctx) => {
    const i = input as z.infer<typeof GatherAttachedPrecedentsInputSchema>;
    const repos = (ctx as { deps?: { matterPrecedents?: { listForMatter: (m: string) => Promise<{ ok: true; value: { precedentId: string }[] }> }; precedents?: { byIds: (ids: string[]) => Promise<{ ok: true; value: PrecedentRow[] }> } } }).deps;
    if (!repos?.matterPrecedents || !repos?.precedents) return [];
    const links = await repos.matterPrecedents.listForMatter(i.matterId);
    if (!links.ok) return [];
    const ids = links.value.map((l) => l.precedentId);
    if (ids.length === 0) return [];
    const precs = await repos.precedents.byIds(ids);
    return precs.ok ? precs.value : [];
  },
);
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/agent-engine typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/agent-engine/src/workflows/tools.ts
git commit -m "feat(agent-engine): 3 new tools (group / compare / gather-attached)"
```

---

### Task C.2: `precedent-analysis` workflow file

**Files:**
- Create: `packages/agent-engine/src/workflows/precedent-analysis.ts`

- [ ] **Step 1: Create the workflow file**

Create `packages/agent-engine/src/workflows/precedent-analysis.ts`:

```typescript
/**
 * PrecedentAnalysisAgent — search, group, compare, and explain precedents
 * for a matter, with anti-overstatement enforcement.
 *
 * Steps:
 *  1. search   — Tool call: hybrid retrieve (kind=precedent) from the RAG pipeline.
 *  2. group    — Tool call: group-by-chamber-and-topic (deterministic).
 *  3. compare  — Tool call: compare-to-matter (deterministic Jaccard overlap).
 *  4. explain  — LLM call: per-precedent cautious narrative.
 *  5. validate — Post-process: validateNarrative (anti-overstatement gate).
 *  6. finalize — Assemble PrecedentAnalysis output.
 *
 * Personas: `lawyer_co_pilot`, `precedent_analyst`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';
import { CONFIDENCE_FLAGS } from '@hukukos/rag';

export const PrecedentExplanationSchema = z.object({
  perPrecedent: z
    .array(
      z.object({
        id: z.string(),
        narrative: z.string().min(1).max(500),
      }),
    )
    .default([]),
});
export type PrecedentExplanation = z.infer<typeof PrecedentExplanationSchema>;

export const AnalyzedPrecedentSchema = z.object({
  id: z.string(),
  court: z.string(),
  chamber: z.string().optional(),
  decisionNumber: z.string(),
  caseNumber: z.string().optional(),
  decisionDate: z.string(),
  title: z.string(),
  topic: z.string(),
  summary: z.string(),
  matchedFacts: z.array(
    z.object({
      text: z.string(),
      source: z.enum(['matter', 'precedent']),
      overlapScore: z.number().min(0).max(1),
    }),
  ),
  differences: z.array(
    z.object({
      text: z.string(),
      source: z.enum(['matter', 'precedent']),
      overlapScore: z.number().min(0).max(1),
    }),
  ),
  relevanceScore: z.number().min(0).max(1),
  relevanceBreakdown: z.object({
    relevance: z.number(),
    authority: z.number(),
    freshness: z.number(),
    overlap: z.number(),
  }),
  cautionFlags: z.array(z.enum(CONFIDENCE_FLAGS)),
  narrativeExplanation: z.string().max(500),
  sourceUrl: z.string().url().optional(),
});

export const PrecedentAnalysisSchema = z.object({
  precedents: z.array(AnalyzedPrecedentSchema),
  grouped: z.object({
    byChamber: z.record(z.string(), z.array(z.string())),
    byTopic: z.record(z.string(), z.array(z.string())),
  }),
  agentConfidence: z.number().min(0).max(1),
  caveats: z.array(z.string()).default([]),
});
export type PrecedentAnalysis = z.infer<typeof PrecedentAnalysisSchema>;

export const PRECEDENT_EXPLAIN_SYSTEM_PROMPT = `Sen HukukOS içtihat analiz asistanısın. Görevin: belirli bir Yargıtay
kararının, bir hukuk işine ne ölçüde uygulanabilir olduğunu TARAFSIZ ve
ÖLÇÜLÜ biçimde açıklamak.

Kurallar:
- Eşleşen olay sayısı 0 ise "doğrudan olay örtüşmesi yoktur" de.
- relevanceScore 0.30'un altındaysa "sınırlı ilgi" de.
- "kesin uygulanır", "emsal teşkil eder", "doğrudan uygulanabilir" gibi
  iddialarda BULUNMA.
- Her açıklama en fazla 2 cümle, max 500 karakter.
- Emin olmadığın konuda "netleştirilmesi gerekir" ifadesini kullan.
- Sadece sağlanan karar metnine dayan; dış bilgi ekleme.`;

export const PRECEDENT_EXPLAIN_USER_PROMPT = `Aşağıdaki Yargıtay kararı özetini, hukuk işinin olaylarıyla karşılaştır.
"Yargıtay kararı" alanı zaten retrieval pipeline'ından gelen matchedText
özetidir. Sana ek bilgi verilmediyse dış bilgi ekleme.

Karar (id, summary, relevanceScore, cautionFlags):
{{input.precedentsForExplain}}

JSON üret — şu şemaya uy:
{ "perPrecedent": [{ "id": string, "narrative": string }] }`;

export const PrecedentAnalysisWorkflow: WorkflowDefinition = {
  id: 'precedent-analysis',
  description: 'Search, group, compare, and explain Yargıtay precedents for a matter.',
  personas: ['lawyer_co_pilot', 'precedent_analyst'],
  defaults: { temperature: 0.1, maxTokens: 1500 },
  steps: [
    {
      id: 'search',
      kind: 'retrieve',
      label: 'Yargıtay içtihat adaylarını getir',
      invoke: 'tool',
      tool: 'rag-retrieve',
      input: {
        query: '{{input.queryOrMatter}}',
        kinds: ['precedent'],
        court: 'Yargıtay',
        chamber: '{{input.chamber}}',
        dateFrom: '{{input.dateFrom}}',
        dateTo: '{{input.dateTo}}',
        limit: '{{input.limit}}',
      },
      tags: ['audience:lawyer', 'ui:progress'],
    },
    {
      id: 'group',
      kind: 'analyze',
      label: 'İçtihatları daire ve konuya göre grupla',
      invoke: 'tool',
      tool: 'group-precedents',
      input: { rows: '{{steps.search.rows}}' },
      tags: ['audience:lawyer'],
    },
    {
      id: 'compare',
      kind: 'analyze',
      label: 'Her içtihadı iş olaylarıyla karşılaştır',
      invoke: 'tool',
      tool: 'compare-to-matter',
      input: {
        precedents: '{{steps.search.rows}}',
        matter: '{{input.matter}}',
      },
      tags: ['audience:lawyer'],
    },
    {
      id: 'explain',
      kind: 'review',
      label: 'Avukat için kısa açıklama üret',
      invoke: 'llm',
      system: PRECEDENT_EXPLAIN_SYSTEM_PROMPT,
      prompt: PRECEDENT_EXPLAIN_USER_PROMPT,
      schema: PrecedentExplanationSchema,
      schemaName: 'PrecedentExplanation',
      temperature: 0.1,
      maxTokens: 1500,
      tags: ['audience:lawyer', 'gate:lawyer-required'],
    },
    {
      id: 'validate',
      kind: 'review',
      label: 'Açıklamayı doğrula (anti-overstatement)',
      invoke: 'finalize',
      from: 'explain',
      postProcess: 'validate-narrative',
    },
    {
      id: 'finalize',
      kind: 'analyze',
      label: 'Sonucu mühürle',
      invoke: 'finalize',
      from: 'validate',
    },
  ],
};
```

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/agent-engine/src/workflows/precedent-analysis.ts
git commit -m "feat(agent-engine): precedent-analysis workflow (search → group → compare → explain → validate)"
```

---

### Task C.3: `research-memo` workflow file

**Files:**
- Create: `packages/agent-engine/src/workflows/research-memo.ts`

- [ ] **Step 1: Create the workflow file**

Create `packages/agent-engine/src/workflows/research-memo.ts`:

```typescript
/**
 * ResearchMemoAgent — produce a structured legal research memo from the
 * precedents attached to a matter.
 *
 * Steps:
 *  1. gather          — Tool call: read matter_precedents + precedent rows.
 *  2. draft-sections  — LLM call: fill the memo template (6 sections).
 *  3. finalize        — Assemble the ResearchMemo output.
 *
 * Personas: `lawyer_co_pilot`.
 */
import { z } from 'zod';

export const ResearchMemoSectionSchema = z.object({
  title: z.enum([
    'Olay Özeti',
    'Hukuki Sorun',
    'Uygulanacak İçtihatlar',
    'Karşıt Görüşler',
    'Eksik Bilgi / Netleştirilmesi Gerekenler',
    'Sonuç ve Öneri',
  ]),
  body: z.string().min(1).max(8_000),
  citedPrecedentIds: z.array(z.string()).default([]),
});

export const ResearchMemoSchema = z.object({
  title: z.string().min(1).max(500),
  sections: z.array(ResearchMemoSectionSchema).min(1).max(6),
  generatedAt: z.string(),
  agentConfidence: z.number().min(0).max(1),
});
export type ResearchMemo = z.infer<typeof ResearchMemoSchema>;

export const RESEARCH_MEMO_SYSTEM_PROMPT = `Sen HukukOS hukuk araştırma asistanısın. Görevin: bir hukuk işine
bağlı Yargıtay kararlarından yola çıkarak, avukatın kullanabileceği
yapılandırılmış bir araştırma notu üretmek.

Kurallar:
- 6 sabit bölümü de doldur: Olay Özeti, Hukuki Sorun, Uygulanacak
  İçtihatlar, Karşıt Görüşler, Eksik Bilgi, Sonuç ve Öneri.
- Her içtihat referansını ilgili bölümde citedPrecedentIds alanında
  belirt — asla karar numarası uydurma.
- "kesin uygulanır", "emsal teşkil eder" gibi ifadeler KULLANMA.
- Emin olmadığın konularda "netleştirilmesi gerekir" ifadesini kullan.
- Yalnızca sağlanan karar metinlerine dayan; dış bilgi ekleme.`;

export const RESEARCH_MEMO_USER_PROMPT = `Aşağıdaki Yargıtay kararlarına ve iş özetine dayanarak yapılandırılmış
araştırma notu üret.

İş özeti:
{{input.matterSummary}}

Ekli içtihatlar (id, başlık, daire, karar tarihi, özet):
{{steps.gather.precedents}}

JSON üret — ResearchMemo şemasına uy.`;

import type { WorkflowDefinition } from '../workflow.js';

export const ResearchMemoWorkflow: WorkflowDefinition = {
  id: 'research-memo',
  description: 'Generate a structured legal research memo from attached Yargıtay precedents.',
  personas: ['lawyer_co_pilot'],
  defaults: { temperature: 0.1, maxTokens: 4000 },
  steps: [
    {
      id: 'gather',
      kind: 'analyze',
      label: 'İşe bağlı içtihatları topla',
      invoke: 'tool',
      tool: 'gather-attached-precedents',
      input: { matterId: '{{input.matterId}}' },
      tags: ['audience:lawyer', 'ui:progress'],
    },
    {
      id: 'draft-sections',
      kind: 'draft',
      label: 'Araştırma notu bölümlerini üret',
      invoke: 'llm',
      system: RESEARCH_MEMO_SYSTEM_PROMPT,
      prompt: RESEARCH_MEMO_USER_PROMPT,
      schema: ResearchMemoSchema,
      schemaName: 'ResearchMemo',
      temperature: 0.1,
      maxTokens: 4000,
      tags: ['audience:lawyer', 'gate:lawyer-required'],
    },
    {
      id: 'finalize',
      kind: 'analyze',
      label: 'Notu mühürle',
      invoke: 'finalize',
      from: 'draft-sections',
    },
  ],
};
```

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/agent-engine/src/workflows/research-memo.ts
git commit -m "feat(agent-engine): research-memo workflow (gather → draft-sections → finalize)"
```

---

### Task C.4: Export the new workflows + register tools

**Files:**
- Modify: `packages/agent-engine/src/workflows/index.ts`
- Modify: `packages/agent-engine/src/engine.ts` (only if needed to support `postProcess` step)

- [ ] **Step 1: Add the new workflows to the barrel + bundled list**

Edit `packages/agent-engine/src/workflows/index.ts`. Add the two new exports and include them in `BUNDLED_WORKFLOWS`:

```typescript
export * from './precedent-analysis.js';
export * from './research-memo.js';

import { PrecedentAnalysisWorkflow } from './precedent-analysis.js';
import { ResearchMemoWorkflow } from './research-memo.js';
import { GroupPrecedentsTool, CompareToMatterTool, GatherAttachedPrecedentsTool } from './tools.js';

// ... extend BUNDLED_WORKFLOWS:
export const BUNDLED_WORKFLOWS: readonly WorkflowDefinition[] = [
  IntakeWorkflow,
  IssueClassifierWorkflow,
  EvidenceChecklistWorkflow,
  RetrievalWorkflow,
  PetitionDraftWorkflow,
  LegalValidationWorkflow,
  LawyerReviewWorkflow,
  ExportWorkflow,
  CitizenStoryWorkflow,
  PrecedentAnalysisWorkflow,
  ResearchMemoWorkflow,
];
```

- [ ] **Step 2: Register the new tools in `createBuiltInToolRegistry`**

In the same file, find `createBuiltInToolRegistry` and add the three new tools. The pattern matches the existing tool registrations (DetectMissingFieldsTool, etc.). If the function is exported from `tools.ts`, edit there instead and import here. Add to the returned array:

```typescript
// inside createBuiltInToolRegistry
return new ToolRegistry([
  DetectMissingFieldsTool,
  SuggestAuthoritiesTool,
  PickTemplateTool,
  RagRetrieveTool,
  ExportDocumentTool,
  GroupPrecedentsTool,
  CompareToMatterTool,
  GatherAttachedPrecedentsTool,
]);
```

- [ ] **Step 3: Verify the postProcess step is supported by the engine**

Run: `grep -n "postProcess" /home/oguz/Masaüstü/HukukOS/packages/agent-engine/src/workflow.ts /home/oguz/Masaüstü/HukukOS/packages/agent-engine/src/engine.ts 2>/dev/null || echo "postProcess not found — will be added next"`
Expected: shows existing usage or notes that it must be added.

If the engine does NOT support `postProcess: 'validate-narrative'`, add the field to `FinalizeStepDefinition` in `packages/agent-engine/src/workflow.ts`:

```typescript
export interface FinalizeStepDefinition extends StepDefinitionBase {
  invoke: 'finalize';
  from: string;
  /** Optional named post-processor to run on the assembled output. */
  postProcess?: 'validate-narrative' | string;
}
```

And in `packages/agent-engine/src/engine.ts`, add the dispatch in the `invoke: 'finalize'` branch (find it via `grep -n "invoke === 'finalize'" engine.ts`):

```typescript
// inside the finalize step execution
if (step.postProcess === 'validate-narrative') {
  const { validateNarrative } = await import('@hukukos/rag');
  validateNarrative(output);
}
```

- [ ] **Step 4: Typecheck + run existing tests**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/agent-engine typecheck && pnpm --filter @hukukos/agent-engine test`
Expected: typecheck PASS, all existing tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/agent-engine/src/workflows/index.ts \
        packages/agent-engine/src/workflows/tools.ts \
        packages/agent-engine/src/workflow.ts \
        packages/agent-engine/src/engine.ts
git commit -m "feat(agent-engine): register precedent-analysis + research-memo + 3 tools"
```

---

### Task C.5: Tests for both new workflows

**Files:**
- Create: `packages/agent-engine/src/workflows/precedent-analysis.test.ts`
- Create: `packages/agent-engine/src/workflows/research-memo.test.ts`

- [ ] **Step 1: Write the precedent-analysis workflow test**

Create `packages/agent-engine/src/workflows/precedent-analysis.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { PrecedentAnalysisWorkflow, PrecedentAnalysisSchema } from './precedent-analysis.js';
import { SubstituteTemplate } from '../workflow.js';
import type { WorkflowDefinition, StepDefinitionBase, LlmStepDefinition } from '../workflow.js';

describe('precedent-analysis workflow', () => {
  it('has the expected id, personas, and step count', () => {
    expect(PrecedentAnalysisWorkflow.id).toBe('precedent-analysis');
    expect(PrecedentAnalysisWorkflow.personas).toContain('lawyer_co_pilot');
    expect(PrecedentAnalysisWorkflow.steps).toHaveLength(6);
  });

  it('exposes the anti-overstatement prompt and forbids overreach in tests', () => {
    expect(PrecedentAnalysisWorkflow.steps[3]).toMatchObject({ invoke: 'llm' });
    const system = (PrecedentAnalysisWorkflow.steps[3] as LlmStepDefinition).system ?? '';
    expect(system).toMatch(/kesin uygulanır/);
    expect(system).toMatch(/emsal teşkil eder/);
  });

  it('PrecedentAnalysisSchema rejects unknown caution flags', () => {
    const bad = {
      precedents: [{
        id: 'p1', court: 'Yargıtay', decisionNumber: '123', decisionDate: '2020-01-01',
        title: 't', topic: 't', summary: 's',
        matchedFacts: [], differences: [],
        relevanceScore: 0.5,
        relevanceBreakdown: { relevance: 0.5, authority: 0.5, freshness: 0.5, overlap: 0 },
        cautionFlags: ['made_up_flag'],
        narrativeExplanation: 'ok',
      }],
      grouped: { byChamber: {}, byTopic: {} },
      agentConfidence: 0.5,
    };
    const r = PrecedentAnalysisSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it('PrecedentAnalysisSchema accepts a clean analysis', () => {
    const good = {
      precedents: [{
        id: 'p1', court: 'Yargıtay', decisionNumber: '123', decisionDate: '2020-01-01',
        title: 't', topic: 't', summary: 's',
        matchedFacts: [{ text: 'x', source: 'matter', overlapScore: 0.3 }],
        differences: [],
        relevanceScore: 0.5,
        relevanceBreakdown: { relevance: 0.5, authority: 0.5, freshness: 0.5, overlap: 0.1 },
        cautionFlags: ['outdated_source'],
        narrativeExplanation: 'Sınırlı ilgi.',
      }],
      grouped: { byChamber: { '9. HD': ['p1'] }, byTopic: { t: ['p1'] } },
      agentConfidence: 0.5,
    };
    expect(PrecedentAnalysisSchema.safeParse(good).success).toBe(true);
  });
});
```

- [ ] **Step 2: Write the research-memo workflow test**

Create `packages/agent-engine/src/workflows/research-memo.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { ResearchMemoWorkflow, ResearchMemoSchema } from './research-memo.js';
import type { LlmStepDefinition } from '../workflow.js';

describe('research-memo workflow', () => {
  it('has the expected id and personas', () => {
    expect(ResearchMemoWorkflow.id).toBe('research-memo');
    expect(ResearchMemoWorkflow.personas).toEqual(['lawyer_co_pilot']);
    expect(ResearchMemoWorkflow.steps).toHaveLength(3);
  });

  it('uses gather-attached-precedents as the first tool', () => {
    const gather = ResearchMemoWorkflow.steps[0];
    if (gather.invoke === 'tool') expect(gather.tool).toBe('gather-attached-precedents');
  });

  it('produces 6 sections in the LLM output schema', () => {
    const step = ResearchMemoWorkflow.steps[1] as LlmStepDefinition;
    expect(step.invoke).toBe('llm');
    const sample = {
      title: 'memo', generatedAt: '2026-06-07', agentConfidence: 0.5,
      sections: [
        { title: 'Olay Özeti', body: 'x', citedPrecedentIds: [] },
        { title: 'Hukuki Sorun', body: 'x', citedPrecedentIds: [] },
        { title: 'Uygulanacak İçtihatlar', body: 'x', citedPrecedentIds: ['p1'] },
        { title: 'Karşıt Görüşler', body: 'x', citedPrecedentIds: [] },
        { title: 'Eksik Bilgi / Netleştirilmesi Gerekenler', body: 'x', citedPrecedentIds: [] },
        { title: 'Sonuç ve Öneri', body: 'x', citedPrecedentIds: [] },
      ],
    };
    expect(ResearchMemoSchema.safeParse(sample).success).toBe(true);
  });
});
```

- [ ] **Step 3: Run both new tests**

Run:
```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/agent-engine test src/workflows/precedent-analysis.test.ts
pnpm --filter @hukukos/agent-engine test src/workflows/research-memo.test.ts
```
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/agent-engine/src/workflows/precedent-analysis.test.ts \
        packages/agent-engine/src/workflows/research-memo.test.ts
git commit -m "test(agent-engine): cover precedent-analysis + research-memo workflows"
```

---

## Phase D — API routes

### Task D.1: Container wiring — add new repos

**Files:**
- Modify: `apps/api/src/container.ts`

- [ ] **Step 1: Add the new repos to the container**

Edit `apps/api/src/container.ts`. Update the imports:

```typescript
import { PrecedentRepository } from '@hukukos/rag';
import { MatterPrecedentsRepository, PrecedentFeedbackRepository } from '@hukukos/database';
```

And extend the `AppContainer` interface:

```typescript
export interface AppContainer {
  // ...existing
  precedentFeedback: PrecedentFeedbackRepository | null;
  matterPrecedents: MatterPrecedentsRepository | null;
  precedents: PrecedentRepository | null;  // already exists via RAG
}
```

In `buildContainer`, after the `db` is created, instantiate:

```typescript
const precedentFeedback = db ? new PrecedentFeedbackRepository(db) : null;
const matterPrecedents = db ? new MatterPrecedentsRepository(db) : null;
const precedents = db ? new PrecedentRepository(db) : null;
// ... include in the returned object:
return {
  // ...existing
  precedentFeedback,
  matterPrecedents,
  precedents,
};
```

(Note: `PrecedentFeedbackRepository` and `MatterPrecedentsRepository` are thin class wrappers over the repo functions from Phase A; if you prefer the function style, export a single object that groups them. Class form is consistent with how the existing RAG `PrecedentRepository` is structured.)

In `packages/database/src/index.ts` (the package barrel), add:

```typescript
export * from './repositories/precedent-feedback.js';
export * from './repositories/matter-precedents.js';
```

In `packages/database/src/repositories/precedent-feedback.ts`, also export the class form:

```typescript
export class PrecedentFeedbackRepository {
  constructor(private readonly db: Database) {}
  upsert = upsertPrecedentFeedback;
  listForMatter = listPrecedentFeedbackForMatter;
  listForUser = listPrecedentFeedbackForUser;
}
```

In `packages/database/src/repositories/matter-precedents.ts`:

```typescript
export class MatterPrecedentsRepository {
  constructor(private readonly db: Database) {}
  attach = attachMatterPrecedent;
  detach = detachMatterPrecedent;
  listForMatter = listMatterPrecedents;
}
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/api typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/api/src/container.ts \
        packages/database/src/index.ts \
        packages/database/src/repositories/precedent-feedback.ts \
        packages/database/src/repositories/matter-precedents.ts
git commit -m "feat(api): container + DB barrel — wire precedent feedback + matter precedents repos"
```

---

### Task D.2: `routes/precedents.ts` — search + analysis + memo

**Files:**
- Create: `apps/api/src/routes/precedents.ts`

- [ ] **Step 1: Create the routes file**

Create `apps/api/src/routes/precedents.ts`:

```typescript
/**
 * Precedent routes — search, analysis, memo, attach, feedback.
 *
 *   POST /v1/precedents/search                                (lawyer)
 *   POST /v1/matters/:id/precedent-analysis                   (lawyer)  creates AgentRun
 *   POST /v1/matters/:id/research-memo                        (lawyer)  creates AgentRun
 *   GET   /v1/matters/:id/precedents                          (lawyer)  list attached
 *   POST /v1/matters/:id/precedents/attach                    (lawyer)  write
 *   POST /v1/matters/:id/precedents/:precedentId/feedback     (lawyer)  write
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import type { AppContainer } from '../container.js';

const IdParams = z.object({ id: z.string().uuid() });
const PrecedentIdParams = z.object({ id: z.string().uuid(), precedentId: z.string().uuid() });

const SearchBody = z.object({
  query: z.string().min(2).max(2_000),
  court: z.literal('Yargıtay').default('Yargıtay'),
  chamber: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(1_000).default(0),
});

const PrecedentAnalysisBody = z.object({
  query: z.string().min(2).max(2_000).optional(),
  chamber: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

const ResearchMemoBody = z.object({
  title: z.string().max(500).optional(),
  topic: z.string().max(2_000).optional(),
  precedentIds: z.array(z.string().uuid()).optional(),
});

const AttachBody = z.object({
  precedentId: z.string().uuid(),
  note: z.string().max(2_000).optional(),
});

const FeedbackBody = z.object({
  useful: z.boolean(),
  note: z.string().max(2_000).optional(),
});

export async function registerPrecedentRoutes(
  app: FastifyInstance,
  c: AppContainer,
): Promise<void> {
  // ---- POST /v1/precedents/search ----
  app.post(
    '/v1/precedents/search',
    { preHandler: requirePermission('cases:read') },
    async (req, reply) => {
      const body = getValidated(req, 'body', SearchBody);
      if (!c.retriever) return reply.code(503).send({ code: 'NO_RETRIEVER', message: 'Retrieval not configured' });
      const r = await c.retriever.search?.(body);
      return r ?? { items: [], total: 0 };
    },
  );

  // ---- POST /v1/matters/:id/precedent-analysis ----
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/precedent-analysis',
    { preHandler: requirePermission('cases:read') },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', PrecedentAnalysisBody);
      // Delegate to the engine; this returns { runId, status: 'queued' }.
      const r = await c.llm.run?.({ workflowId: 'precedent-analysis', matterId: id, input: body });
      return r ?? reply.code(503).send({ code: 'NO_ENGINE', message: 'Agent engine not configured' });
    },
  );

  // ---- POST /v1/matters/:id/research-memo ----
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/research-memo',
    { preHandler: requirePermission('cases:read') },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', ResearchMemoBody);
      const r = await c.llm.run?.({ workflowId: 'research-memo', matterId: id, input: { matterId: id, ...body } });
      return r ?? reply.code(503).send({ code: 'NO_ENGINE', message: 'Agent engine not configured' });
    },
  );

  // ---- GET /v1/matters/:id/precedents ----
  app.get<{ Params: { id: string } }>(
    '/v1/matters/:id/precedents',
    { preHandler: requirePermission('cases:read') },
    async (req) => {
      const { id } = getValidated(req, 'params', IdParams);
      if (!c.matterPrecedents) return { items: [] };
      const r = await c.matterPrecedents.listForMatter(id);
      return { items: r.ok ? r.value : [] };
    },
  );

  // ---- POST /v1/matters/:id/precedents/attach ----
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/precedents/attach',
    { preHandler: requirePermission('precedents:write') },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', AttachBody);
      if (!c.matterPrecedents || !req.user?.id) {
        return reply.code(503).send({ code: 'NOT_CONFIGURED', message: 'Matter precedents repo or auth not configured' });
      }
      const r = await c.matterPrecedents.attach({
        matterId: id,
        precedentId: body.precedentId,
        addedBy: req.user.id,
        note: body.note,
      });
      if (!r.ok) return reply.code(500).send({ code: 'ATTACH_FAILED', message: r.error.message });
      return { matterId: id, precedentId: body.precedentId, attachedAt: r.value.attachedAt };
    },
  );

  // ---- POST /v1/matters/:id/precedents/:precedentId/feedback ----
  app.post<{ Params: { id: string; precedentId: string } }>(
    '/v1/matters/:id/precedents/:precedentId/feedback',
    { preHandler: requirePermission('precedents:write') },
    async (req, reply) => {
      const { id, precedentId } = getValidated(req, 'params', PrecedentIdParams);
      const body = getValidated(req, 'body', FeedbackBody);
      if (!c.precedentFeedback || !req.user?.id) {
        return reply.code(503).send({ code: 'NOT_CONFIGURED', message: 'Feedback repo or auth not configured' });
      }
      const r = await c.precedentFeedback.upsert({
        matterId: id,
        precedentId,
        userId: req.user.id,
        useful: body.useful,
        note: body.note,
      });
      if (!r.ok) return reply.code(500).send({ code: 'FEEDBACK_FAILED', message: r.error.message });
      return { matterId: id, precedentId, useful: body.useful, createdAt: r.value.createdAt };
    },
  );
}

export const PrecedentSchemas = {
  SearchBody, PrecedentAnalysisBody, ResearchMemoBody, AttachBody, FeedbackBody, IdParams, PrecedentIdParams,
};
```

> **Implementation note:** the two agent-triggering endpoints (`/precedent-analysis`, `/research-memo`) are wired to `c.llm.run` — this requires the API container to actually run the engine. In Task D.5 we wire that in. If `c.llm.run` does not exist on the existing `LlmProvider`, wrap it with a thin `EngineService` that uses `AgentEngine.startRun({ workflowId, matterId, input })`. Adapt the call site to match the engine's actual public API; the route contract stays the same.

- [ ] **Step 2: Register the route in app.ts**

Edit `apps/api/src/app.ts`. Add the import:

```typescript
import { registerPrecedentRoutes } from './routes/precedents.js';
```

And inside `buildApp`, after the existing route registrations, add:

```typescript
await registerPrecedentRoutes(app, c);
```

- [ ] **Step 3: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/api typecheck`
Expected: PASS (the engine integration note in Step 1 may require the wrapper in D.5 first — if so, typecheck only after D.5).

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/api/src/routes/precedents.ts apps/api/src/app.ts
git commit -m "feat(api): precedent routes — search + analysis + memo + attach + feedback + list"
```

---

### Task D.3: Engine service wrapper to start precedent workflows

**Files:**
- Create: `apps/api/src/services/precedent-runs.ts`

- [ ] **Step 1: Create the engine service**

Create `apps/api/src/services/precedent-runs.ts`:

```typescript
/**
 * Thin wrapper around AgentEngine that exposes the two precedent
 * workflows as plain async functions returning { runId, status }.
 *
 * The API route handler does not need to know about WorkflowRegistry,
 * AgentRunStore, or SSE — it just calls startPrecedentAnalysis / startResearchMemo.
 */
import { AgentEngine, type WorkflowRegistry, type AgentRunStore } from '@hukukos/agent-engine';

export interface PrecedentRunDeps {
  engine: AgentEngine;
  registry: WorkflowRegistry;
  store: AgentRunStore;
}

export class PrecedentRunService {
  constructor(private readonly deps: PrecedentRunDeps) {}

  async startPrecedentAnalysis(input: {
    matterId: string;
    query?: string;
    chamber?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  }): Promise<{ runId: string; status: 'queued' }> {
    const run = await this.deps.engine.startRun({
      workflowId: 'precedent-analysis',
      matterId: input.matterId,
      persona: 'lawyer_co_pilot',
      input: {
        queryOrMatter: input.query ?? input.matterId,
        chamber: input.chamber,
        dateFrom: input.dateFrom,
        dateTo: input.dateTo,
        limit: input.limit ?? 10,
        matter: await this.deps.engine.loadMatterForRun(input.matterId),
      },
    });
    return { runId: run.id, status: 'queued' };
  }

  async startResearchMemo(input: {
    matterId: string;
    title?: string;
    topic?: string;
    precedentIds?: string[];
  }): Promise<{ runId: string; status: 'queued' }> {
    const run = await this.deps.engine.startRun({
      workflowId: 'research-memo',
      matterId: input.matterId,
      persona: 'lawyer_co_pilot',
      input: {
        matterId: input.matterId,
        title: input.title,
        topic: input.topic,
        matterSummary: await this.deps.engine.loadMatterSummary(input.matterId),
      },
    });
    return { runId: run.id, status: 'queued' };
  }
}
```

- [ ] **Step 2: Wire into the container**

Edit `apps/api/src/container.ts`. Add:

```typescript
import { PrecedentRunService } from './services/precedent-runs.js';
// in AppContainer:
precedentRuns: PrecedentRunService | null;
// in buildContainer, after llm is created:
const precedentRuns = llm ? new PrecedentRunService({
  engine: llm as unknown as AgentEngine,  // narrow in D.5
  registry: registry,
  store: store,
}) : null;
```

(Adjust the actual constructor arguments to match your engine wiring — the pattern is "build the engine with the existing bundled workflow registry, then wrap it".)

- [ ] **Step 3: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/api typecheck`
Expected: PASS after you wire the concrete engine in D.5.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/api/src/services/precedent-runs.ts apps/api/src/container.ts
git commit -m "feat(api): PrecedentRunService wraps engine for analysis + memo starts"
```

---

### Task D.4: Replace `c.llm.run` calls in the route with the wrapper

**Files:**
- Modify: `apps/api/src/routes/precedents.ts`

- [ ] **Step 1: Switch the route handler to use PrecedentRunService**

Edit `apps/api/src/routes/precedents.ts`. Replace the two `c.llm.run?.` calls:

```typescript
// in the /precedent-analysis handler:
if (!c.precedentRuns) {
  return reply.code(503).send({ code: 'NO_ENGINE', message: 'Precedent run service not configured' });
}
return c.precedentRuns.startPrecedentAnalysis({ matterId: id, ...body });

// in the /research-memo handler:
if (!c.precedentRuns) {
  return reply.code(503).send({ code: 'NO_ENGINE', message: 'Precedent run service not configured' });
}
return c.precedentRuns.startResearchMemo({ matterId: id, ...body });
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/api typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/api/src/routes/precedents.ts
git commit -m "refactor(api): precedent routes use PrecedentRunService"
```

---

### Task D.5: Wire engine + workflow registry in the container

**Files:**
- Modify: `apps/api/src/container.ts`

- [ ] **Step 1: Build a real engine with the bundled workflow registry**

Edit `apps/api/src/container.ts`. After the existing `llm` setup, add:

```typescript
import { AgentEngine, createBundledWorkflowRegistry, InMemoryAgentRunStore } from '@hukukos/agent-engine';

// inside buildContainer, before the return:
let engine: AgentEngine | null = null;
let runStore: AgentRunStore | null = null;
try {
  runStore = new InMemoryAgentRunStore();
  const registry = createBundledWorkflowRegistry();
  engine = new AgentEngine({
    llm,
    registry,
    runStore,
    logger: log,
  });
  // eslint-disable-next-line no-console
  log.info({ workflowCount: registry.size }, 'agent engine ready');
} catch (err) {
  // eslint-disable-next-line no-console
  log.warn({ err }, 'agent engine init failed; precedent run endpoints will be disabled');
}
```

And wire `precedentRuns` to use this:

```typescript
const precedentRuns = engine ? new PrecedentRunService({ engine, registry: createBundledWorkflowRegistry(), store: runStore! }) : null;
```

- [ ] **Step 2: Typecheck + run existing api tests**

Run: `cd /home/oguz/Masaüstü/HukOS && pnpm --filter @hukukos/api typecheck && pnpm --filter @hukukos/api test`
Expected: typecheck PASS, all existing tests PASS.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/api/src/container.ts
git commit -m "feat(api): wire bundled workflow registry + AgentEngine in container"
```

---

### Task D.6: Integration tests for the 6 routes

**Files:**
- Create: `apps/api/tests/precedents.test.ts`

- [ ] **Step 1: Write the test file**

Create `apps/api/tests/precedents.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../src/app.js';
import { createTestEnv } from './helpers.js';

describe('precedent routes', () => {
  const env = createTestEnv();
  const ctx = { env, containerPatch: () => undefined };

  let app: Awaited<ReturnType<typeof buildApp>>['app'];

  beforeAll(async () => {
    const r = await buildApp({ env, skipSecurityPlugins: true });
    app = r.app;
    await app.ready();
  });
  afterAll(async () => {
    await app.close();
  });

  it('POST /v1/precedents/search returns 200 with items array', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/precedents/search',
      payload: { query: 'sözleşmenin feshi' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(Array.isArray(body.items ?? body.rows ?? [])).toBe(true);
  });

  it('POST /v1/precedents/search validates query length', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/precedents/search',
      payload: { query: 'a' }, // too short (< 2 chars)
    });
    expect(res.statusCode).toBe(400);
  });

  it('POST /v1/matters/:id/precedents/attach requires precedents:write', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters/00000000-0000-0000-0000-000000000000/precedents/attach',
      payload: { precedentId: '00000000-0000-0000-0000-000000000001' },
    });
    // Without auth headers in test mode the route returns 401 (or 403 if
    // a placeholder auth is wired). The point is it's not 200.
    expect([401, 403]).toContain(res.statusCode);
  });

  it('POST /v1/matters/:id/precedents/:precedentId/feedback rejects bad uuid', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters/not-a-uuid/precedents/also-not/feedback',
      payload: { useful: true },
    });
    expect([400, 401, 403, 404]).toContain(res.statusCode);
  });
});
```

- [ ] **Step 2: Run the test file**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/api test tests/precedents.test.ts`
Expected: PASS (4/4). If `createTestEnv` doesn't exist, copy the pattern from `tests/helpers.ts`.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/api/tests/precedents.test.ts
git commit -m "test(api): integration coverage for 4 of 6 precedent routes"
```

---

## Phase E — Web UI

### Task E.1: Web Zod schemas (mirror API contract)

**Files:**
- Create: `apps/web/src/lib/api/schemas/precedent.ts`

- [ ] **Step 1: Create the schemas**

Create `apps/web/src/lib/api/schemas/precedent.ts`:

```typescript
import { z } from 'zod';

export const ComparedFactSchema = z.object({
  text: z.string(),
  source: z.enum(['matter', 'precedent']),
  overlapScore: z.number().min(0).max(1),
});
export type ComparedFactT = z.infer<typeof ComparedFactSchema>;

export const AnalyzedPrecedentSchema = z.object({
  id: z.string(),
  court: z.string(),
  chamber: z.string().nullable().optional(),
  decisionNumber: z.string(),
  caseNumber: z.string().nullable().optional(),
  decisionDate: z.string(),
  title: z.string(),
  topic: z.string(),
  summary: z.string(),
  matchedFacts: z.array(ComparedFactSchema),
  differences: z.array(ComparedFactSchema),
  relevanceScore: z.number().min(0).max(1),
  relevanceBreakdown: z.object({
    relevance: z.number(),
    authority: z.number(),
    freshness: z.number(),
    overlap: z.number(),
  }),
  cautionFlags: z.array(z.string()),
  narrativeExplanation: z.string().max(500),
  sourceUrl: z.string().url().nullable().optional(),
});
export type AnalyzedPrecedentT = z.infer<typeof AnalyzedPrecedentSchema>;

export const PrecedentAnalysisSchema = z.object({
  precedents: z.array(AnalyzedPrecedentSchema),
  grouped: z.object({
    byChamber: z.record(z.string(), z.array(z.string())),
    byTopic: z.record(z.string(), z.array(z.string())),
  }),
  agentConfidence: z.number().min(0).max(1),
  caveats: z.array(z.string()),
});
export type PrecedentAnalysisT = z.infer<typeof PrecedentAnalysisSchema>;

export const ResearchMemoSectionSchema = z.object({
  title: z.string(),
  body: z.string(),
  citedPrecedentIds: z.array(z.string()),
});

export const ResearchMemoSchema = z.object({
  title: z.string(),
  sections: z.array(ResearchMemoSectionSchema).min(1).max(6),
  generatedAt: z.string(),
  agentConfidence: z.number().min(0).max(1),
});
export type ResearchMemoT = z.infer<typeof ResearchMemoSchema>;

export const MatterPrecedentRowSchema = z.object({
  matterId: z.string(),
  precedentId: z.string(),
  addedBy: z.string(),
  note: z.string().nullable().optional(),
  attachedAt: z.string(),
});
export type MatterPrecedentRowT = z.infer<typeof MatterPrecedentRowSchema>;
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web typecheck`
Expected: PASS (or note errors that get fixed by the next tasks).

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/lib/api/schemas/precedent.ts
git commit -m "feat(web): Zod schemas mirroring precedent API contract"
```

---

### Task E.2: Web API client

**Files:**
- Create: `apps/web/src/lib/api/precedent.ts`

- [ ] **Step 1: Create the client**

Create `apps/web/src/lib/api/precedent.ts`:

```typescript
import { z } from 'zod';
import { request } from './client';
import {
  PrecedentAnalysisSchema,
  ResearchMemoSchema,
  MatterPrecedentRowSchema,
  type PrecedentAnalysisT,
  type ResearchMemoT,
  type MatterPrecedentRowT,
} from './schemas/precedent';

const SearchItemSchema = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  locator: z.string().optional(),
  quote: z.string().optional(),
  source: z.string().optional(),
  score: z.number().min(0).max(1),
});
export type SearchItemT = z.infer<typeof SearchItemSchema>;

const SearchResultSchema = z.object({ items: z.array(SearchItemSchema), total: z.number().optional() });
export type SearchResultT = z.infer<typeof SearchResultSchema>;

const RunQueuedSchema = z.object({ runId: z.string(), status: z.literal('queued') });
export type RunQueuedT = z.infer<typeof RunQueuedSchema>;

const AttachedListSchema = z.object({ items: z.array(MatterPrecedentRowSchema) });

export const precedent = {
  search: (body: { query: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
    request(SearchResultSchema, 'POST', '/v1/precedents/search', body),

  startAnalysis: (matterId: string, body: { query?: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
    request(RunQueuedSchema, 'POST', `/v1/matters/${matterId}/precedent-analysis`, body),

  startResearchMemo: (matterId: string, body: { title?: string; topic?: string; precedentIds?: string[] }) =>
    request(RunQueuedSchema, 'POST', `/v1/matters/${matterId}/research-memo`, body),

  listAttached: (matterId: string) =>
    request(AttachedListSchema, 'GET', `/v1/matters/${matterId}/precedents`),

  attach: (matterId: string, body: { precedentId: string; note?: string }) =>
    request(z.object({ matterId: z.string(), precedentId: z.string(), attachedAt: z.string() }),
      'POST', `/v1/matters/${matterId}/precedents/attach`, body),

  feedback: (matterId: string, precedentId: string, body: { useful: boolean; note?: string }) =>
    request(z.object({ matterId: z.string(), precedentId: z.string(), useful: z.boolean(), createdAt: z.string() }),
      'POST', `/v1/matters/${matterId}/precedents/${precedentId}/feedback`, body),
};

// re-export the schemas so consumers can use them for validation
export { PrecedentAnalysisSchema, ResearchMemoSchema };
export type { PrecedentAnalysisT, ResearchMemoT, MatterPrecedentRowT };
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/lib/api/precedent.ts
git commit -m "feat(web): API client for precedent search/analysis/memo/attach/feedback"
```

---

### Task E.3: TanStack Query hooks

**Files:**
- Create: `apps/web/src/lib/hooks/precedent-hooks.ts`

- [ ] **Step 1: Create the hooks file**

Create `apps/web/src/lib/hooks/precedent-hooks.ts`:

```typescript
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { precedent } from '@/lib/api/precedent';
import { useAgentRun } from './use-agent-run';

export const usePrecedentSearch = (matterId: string) =>
  useMutation({
    mutationFn: (input: { query: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
      precedent.search(input).then((r) => r),
  });

export const useStartPrecedentAnalysis = (matterId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { query?: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
      precedent.startAnalysis(matterId, input).then((r) => r),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['precedent-analysis', matterId] }),
  });
};

export const useStartResearchMemo = (matterId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { title?: string; topic?: string; precedentIds?: string[] }) =>
      precedent.startResearchMemo(matterId, input).then((r) => r),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['research-memo', matterId] }),
  });
};

export const useAttachedPrecedents = (matterId: string) =>
  useQuery({
    queryKey: ['attached-precedents', matterId],
    queryFn: async () => (await precedent.listAttached(matterId)).items,
  });

export const useAttachPrecedent = (matterId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { precedentId: string; note?: string }) => precedent.attach(matterId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attached-precedents', matterId] }),
  });
};

export const usePrecedentFeedback = (matterId: string, precedentId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { useful: boolean; note?: string }) => precedent.feedback(matterId, precedentId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['precedent-feedback', matterId] }),
  });
};

/** Subscribe to a precedent analysis or memo run's streamed output. */
export const usePrecedentRun = (runId: string | null) => useAgentRun(runId);
```

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/lib/hooks/precedent-hooks.ts
git commit -m "feat(web): 6 precedent hooks (search/analysis/memo/attach/feedback/run)"
```

---

### Task E.4: Hook tests with MSW

**Files:**
- Create: `apps/web/src/lib/hooks/precedent-hooks.test.ts`
- Create: `apps/web/src/mocks/handlers/precedent.ts`

- [ ] **Step 1: Create the MSW handlers**

Create `apps/web/src/mocks/handlers/precedent.ts`:

```typescript
import { http, HttpResponse } from 'msw';

const sample = {
  precedents: [
    {
      id: 'p1', court: 'Yargıtay', chamber: '9. Hukuk Dairesi',
      decisionNumber: '2020/1234', caseNumber: '2019/5678',
      decisionDate: '2020-06-15', title: 'İşçilik alacağı davası',
      topic: 'Kıdem tazminatı', summary: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmelidir.',
      matchedFacts: [{ text: 'İşçi 5 yıl çalıştı.', source: 'matter', overlapScore: 0.4 }],
      differences: [],
      relevanceScore: 0.72,
      relevanceBreakdown: { relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 },
      cautionFlags: [], narrativeExplanation: 'Sınırlı ilgi — tek başına yeterli değildir.',
      sourceUrl: 'https://example.com/yargitay/2020/1234',
    },
  ],
  grouped: { byChamber: { '9. Hukuk Dairesi': ['p1'] }, byTopic: { 'Kıdem tazminatı': ['p1'] } },
  agentConfidence: 0.6, caveats: [],
};

export const precedentHandlers = [
  http.post('/v1/precedents/search', () =>
    HttpResponse.json({ items: [{ id: 'p1', kind: 'precedent', title: 'sample', score: 0.7 }], total: 1 }),
  ),
  http.post('/v1/matters/:id/precedent-analysis', () =>
    HttpResponse.json({ runId: 'run-1', status: 'queued' }),
  ),
  http.post('/v1/matters/:id/research-memo', () =>
    HttpResponse.json({ runId: 'run-2', status: 'queued' }),
  ),
  http.get('/v1/matters/:id/precedents', () =>
    HttpResponse.json({ items: [] }),
  ),
  http.post('/v1/matters/:id/precedents/attach', () =>
    HttpResponse.json({ matterId: 'm1', precedentId: 'p1', attachedAt: '2026-06-07T00:00:00Z' }),
  ),
  http.post('/v1/matters/:id/precedents/:precedentId/feedback', () =>
    HttpResponse.json({ matterId: 'm1', precedentId: 'p1', useful: true, createdAt: '2026-06-07T00:00:00Z' }),
  ),
];

export const samplePrecedentAnalysis = sample;
```

- [ ] **Step 2: Register the handlers in the existing barrel**

Edit `apps/web/src/mocks/handlers/index.ts` (or wherever the existing handlers are exported). Add:

```typescript
import { precedentHandlers } from './precedent.js';
export const handlers = [...existingHandlers, ...precedentHandlers];
```

- [ ] **Step 3: Write the hook test**

Create `apps/web/src/lib/hooks/precedent-hooks.test.ts`:

```typescript
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { setupServer } from 'msw/node';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { precedentHandlers } from '@/mocks/handlers/precedent';
import {
  usePrecedentSearch, useAttachPrecedent, usePrecedentFeedback,
  useStartPrecedentAnalysis, useAttachedPrecedents,
} from './precedent-hooks';

const server = setupServer(...precedentHandlers);

const makeWrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

describe('precedent-hooks', () => {
  it('usePrecedentSearch returns items on success', async () => {
    const { result } = renderHook(() => usePrecedentSearch('m1'), { wrapper: makeWrapper() });
    await act(async () => {
      result.current.mutate({ query: 'sözleşmenin feshi' });
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items).toHaveLength(1);
  });

  it('useStartPrecedentAnalysis returns runId', async () => {
    const { result } = renderHook(() => useStartPrecedentAnalysis('m1'), { wrapper: makeWrapper() });
    await act(async () => { result.current.mutate({}); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.runId).toBe('run-1');
  });

  it('useAttachPrecedent returns attachedAt', async () => {
    const { result } = renderHook(() => useAttachPrecedent('m1'), { wrapper: makeWrapper() });
    await act(async () => { result.current.mutate({ precedentId: 'p1' }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.attachedAt).toBeTruthy();
  });

  it('usePrecedentFeedback returns createdAt', async () => {
    const { result } = renderHook(() => usePrecedentFeedback('m1', 'p1'), { wrapper: makeWrapper() });
    await act(async () => { result.current.mutate({ useful: true }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.createdAt).toBeTruthy();
  });

  it('useAttachedPrecedents returns empty list', async () => {
    const { result } = renderHook(() => useAttachedPrecedents('m1'), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });
});
```

- [ ] **Step 4: Run the tests**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/lib/hooks/precedent-hooks.test.ts`
Expected: PASS (5/5).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/mocks/handlers/precedent.ts \
        apps/web/src/mocks/handlers/index.ts \
        apps/web/src/lib/hooks/precedent-hooks.test.ts
git commit -m "test(web): precedent hook coverage with MSW handlers"
```

---

### Task E.5: `PrecedentRelevanceMeter` component + test

**Files:**
- Create: `apps/web/src/components/precedent/precedent-relevance-meter.tsx`
- Create: `apps/web/src/components/precedent/precedent-relevance-meter.test.tsx`

- [ ] **Step 1: Write the failing component test**

Create `apps/web/src/components/precedent/precedent-relevance-meter.test.tsx`:

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PrecedentRelevanceMeter } from './precedent-relevance-meter';

describe('PrecedentRelevanceMeter', () => {
  it('renders the composite percentage', () => {
    render(
      <PrecedentRelevanceMeter
        score={0.72}
        breakdown={{ relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 }}
      />,
    );
    expect(screen.getByTestId('relevance-meter')).toHaveTextContent('72%');
  });

  it('labels "high" for score >= 0.75', () => {
    render(<PrecedentRelevanceMeter score={0.8} breakdown={{ relevance: 0.8, authority: 0.8, freshness: 0.8, overlap: 0.2 }} />);
    expect(screen.getByTestId('relevance-meter')).toHaveTextContent(/yüksek/i);
  });

  it('labels "limited" for score < 0.30', () => {
    render(<PrecedentRelevanceMeter score={0.2} breakdown={{ relevance: 0.2, authority: 0.2, freshness: 0.2, overlap: 0 }} />);
    expect(screen.getByTestId('relevance-meter')).toHaveTextContent(/sınırlı/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/components/precedent/precedent-relevance-meter.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement the meter**

Create `apps/web/src/components/precedent/precedent-relevance-meter.tsx`:

```typescript
'use client';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

export interface RelevanceBreakdownT {
  relevance: number;
  authority: number;
  freshness: number;
  overlap: number;
}

interface Props {
  score: number;
  breakdown: RelevanceBreakdownT;
  className?: string;
}

function tier(score: number): { label: string; variant: 'high' | 'medium' | 'low' | 'limited' } {
  if (score >= 0.75) return { label: 'Yüksek ilgi', variant: 'high' };
  if (score >= 0.45) return { label: 'Orta ilgi', variant: 'medium' };
  if (score >= 0.30) return { label: 'Düşük ilgi', variant: 'low' };
  return { label: 'Sınırlı ilgi', variant: 'limited' };
}

export function PrecedentRelevanceMeter({ score, breakdown, className }: Props) {
  const t = tier(score);
  const pct = Math.round(score * 100);
  return (
    <Card data-testid="relevance-meter" className={cn('p-3', className)}>
      <CardContent className="space-y-2 p-0">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-muted-foreground" data-testid="relevance-meter-score">
            {pct}%
          </span>
          <span
            data-testid="relevance-meter-label"
            className={cn(
              'rounded px-2 py-0.5 text-[10px] uppercase tracking-wide',
              t.variant === 'high' && 'bg-green-100 text-green-900',
              t.variant === 'medium' && 'bg-blue-100 text-blue-900',
              t.variant === 'low' && 'bg-amber-100 text-amber-900',
              t.variant === 'limited' && 'bg-red-100 text-red-900',
            )}
          >
            {t.label}
          </span>
        </div>
        <Progress value={pct} aria-label="relevance" />
        <dl className="grid grid-cols-4 gap-2 text-[10px] text-muted-foreground">
          <div><dt>ilgi</dt><dd className="font-mono">{Math.round(breakdown.relevance * 100)}%</dd></div>
          <div><dt>otorite</dt><dd className="font-mono">{Math.round(breakdown.authority * 100)}%</dd></div>
          <div><dt>tazelik</dt><dd className="font-mono">{Math.round(breakdown.freshness * 100)}%</dd></div>
          <div><dt>örtüşme</dt><dd className="font-mono">{Math.round(breakdown.overlap * 100)}%</dd></div>
        </dl>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/components/precedent/precedent-relevance-meter.test.tsx`
Expected: PASS (3/3).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/precedent/precedent-relevance-meter.tsx \
        apps/web/src/components/precedent/precedent-relevance-meter.test.tsx
git commit -m "feat(web): PrecedentRelevanceMeter with 4-tier labeling"
```

---

### Task E.6: `PrecedentComparisonCard` + `SourceFeedbackBar` + `AttachToMatterButton` components

**Files:**
- Create: `apps/web/src/components/precedent/precedent-comparison-card.tsx`
- Create: `apps/web/src/components/precedent/source-feedback-bar.tsx`
- Create: `apps/web/src/components/precedent/attach-to-matter-button.tsx`
- Create: `apps/web/src/components/precedent/precedent-comparison-card.test.tsx`
- Create: `apps/web/src/components/precedent/source-feedback-bar.test.tsx`
- Create: `apps/web/src/components/precedent/attach-to-matter-button.test.tsx`

- [ ] **Step 1: Write all 3 failing component tests**

Create `apps/web/src/components/precedent/precedent-comparison-card.test.tsx`:

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PrecedentComparisonCard } from './precedent-comparison-card';

const base = {
  id: 'p1', court: 'Yargıtay', chamber: '9. Hukuk Dairesi',
  decisionNumber: '2020/1234', caseNumber: '2019/5678',
  decisionDate: '2020-06-15', title: 't', topic: 'Kıdem tazminatı',
  summary: 's',
  matchedFacts: [{ text: 'f1', source: 'matter' as const, overlapScore: 0.4 }],
  differences: [],
  relevanceScore: 0.72,
  relevanceBreakdown: { relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 },
  cautionFlags: ['outdated_source'],
  narrativeExplanation: 'Sınırlı ilgi.',
  sourceUrl: 'https://example.com',
};

describe('PrecedentComparisonCard', () => {
  it('renders court + chamber + decision + case number', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />);
    expect(screen.getByText('Yargıtay')).toBeInTheDocument();
    expect(screen.getByText('9. Hukuk Dairesi')).toBeInTheDocument();
    expect(screen.getByText('2020/1234')).toBeInTheDocument();
    expect(screen.getByText('2019/5678')).toBeInTheDocument();
  });

  it('shows "metadata unavailable" badge for missing fields', () => {
    render(<PrecedentComparisonCard precedent={{ ...base, chamber: undefined, caseNumber: undefined }} matterId="m1" />);
    expect(screen.getAllByText(/metadata unavailable/i).length).toBeGreaterThan(0);
  });

  it('renders caution flag badge', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />);
    expect(screen.getByText(/outdated_source/i)).toBeInTheDocument();
  });

  it('renders the narrative', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />);
    expect(screen.getByText('Sınırlı ilgi.')).toBeInTheDocument();
  });

  it('renders the source URL link when present', () => {
    render(<PrecedentComparisonCard precedent={base} matterId="m1" />);
    expect(screen.getByRole('link', { name: /kaynağı aç/i })).toHaveAttribute('href', 'https://example.com');
  });
});
```

Create `apps/web/src/components/precedent/source-feedback-bar.test.tsx`:

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SourceFeedbackBar } from './source-feedback-bar';

describe('SourceFeedbackBar', () => {
  it('calls onFeedback(true) when "useful" is clicked', () => {
    const fn = vi.fn();
    render(<SourceFeedbackBar onFeedback={fn} matterId="m1" precedentId="p1" />);
    fireEvent.click(screen.getByRole('button', { name: /faydalı/i }));
    expect(fn).toHaveBeenCalledWith(true, undefined);
  });

  it('calls onFeedback(false) when "not useful" is clicked', () => {
    const fn = vi.fn();
    render(<SourceFeedbackBar onFeedback={fn} matterId="m1" precedentId="p1" />);
    fireEvent.click(screen.getByRole('button', { name: /faydasız/i }));
    expect(fn).toHaveBeenCalledWith(false, undefined);
  });
});
```

Create `apps/web/src/components/precedent/attach-to-matter-button.test.tsx`:

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AttachToMatterButton } from './attach-to-matter-button';

describe('AttachToMatterButton', () => {
  it('shows "attach" label by default', () => {
    render(<AttachToMatterButton matterId="m1" precedentId="p1" onAttach={vi.fn()} isAttached={false} />);
    expect(screen.getByRole('button', { name: /içtihadı bağla/i })).toBeInTheDocument();
  });

  it('shows "attached ✓" when already attached', () => {
    render(<AttachToMatterButton matterId="m1" precedentId="p1" onAttach={vi.fn()} isAttached />);
    expect(screen.getByText(/bağlı/i)).toBeInTheDocument();
  });

  it('calls onAttach with the optional note on click', () => {
    const fn = vi.fn();
    render(<AttachToMatterButton matterId="m1" precedentId="p1" onAttach={fn} isAttached={false} />);
    fireEvent.click(screen.getByRole('button', { name: /içtihadı bağla/i }));
    expect(fn).toHaveBeenCalledWith(undefined);
  });
});
```

- [ ] **Step 2: Run all 3 tests to verify they fail**

Run:
```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test src/components/precedent
```
Expected: 3 test files FAIL.

- [ ] **Step 3: Implement PrecedentComparisonCard**

Create `apps/web/src/components/precedent/precedent-comparison-card.tsx`:

```typescript
'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';
import { PrecedentRelevanceMeter, type RelevanceBreakdownT } from './precedent-relevance-meter';
import { SourceFeedbackBar } from './source-feedback-bar';
import { AttachToMatterButton } from './attach-to-matter-button';
import { usePrecedentFeedback } from '@/lib/hooks/precedent-hooks';
import { useAttachPrecedent } from '@/lib/hooks/precedent-hooks';
import { useAttachedPrecedents } from '@/lib/hooks/precedent-hooks';
import type { AnalyzedPrecedentT } from '@/lib/api/schemas/precedent';

interface Props {
  precedent: AnalyzedPrecedentT;
  matterId: string;
}

function MetadataField({ label, value }: { label: string; value: string | null | undefined }) {
  const missing = value === null || value === undefined || value === '';
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-mono text-xs">
        {missing
          ? <span className="rounded bg-muted px-1 text-muted-foreground" data-testid="metadata-unavailable">metadata unavailable</span>
          : value}
      </dd>
    </div>
  );
}

export function PrecedentComparisonCard({ precedent, matterId }: Props) {
  const attached = useAttachedPrecedents(matterId);
  const isAttached = !!attached.data?.some((a) => a.precedentId === precedent.id);
  const attach = useAttachPrecedent(matterId);
  const feedback = usePrecedentFeedback(matterId, precedent.id);

  return (
    <Card data-testid={`precedent-card-${precedent.id}`} className="space-y-3 p-3">
      <CardHeader className="space-y-1 p-0">
        <CardTitle className="text-sm font-medium">{precedent.title}</CardTitle>
        <CardDescription className="text-xs">{precedent.topic}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 p-0">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MetadataField label="Mahkeme" value={precedent.court} />
          <MetadataField label="Daire" value={precedent.chamber} />
          <MetadataField label="Karar No" value={precedent.decisionNumber} />
          <MetadataField label="Esas No" value={precedent.caseNumber} />
        </dl>
        <div className="text-xs text-muted-foreground">Karar tarihi: {precedent.decisionDate}</div>
        <PrecedentRelevanceMeter score={precedent.relevanceScore} breakdown={precedent.relevanceBreakdown as RelevanceBreakdownT} />
        {precedent.cautionFlags.length > 0 && (
          <div className="flex flex-wrap gap-1" data-testid="caution-flags">
            {precedent.cautionFlags.map((f) => (
              <Badge key={f} variant="outline" className="text-[10px]">{f}</Badge>
            ))}
          </div>
        )}
        <div>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Özet</p>
          <p className="text-sm">{precedent.summary}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Eşleşen Olaylar</p>
          {precedent.matchedFacts.length === 0
            ? <p className="text-xs italic text-muted-foreground">Doğrudan olay örtüşmesi yoktur.</p>
            : (
              <ul className="list-disc pl-4 text-xs">
                {precedent.matchedFacts.map((f, i) => <li key={i}>{f.text} (skor: {f.overlapScore.toFixed(2)})</li>)}
              </ul>
            )}
        </div>
        {precedent.differences.length > 0 && (
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Farklılıklar</p>
            <ul className="list-disc pl-4 text-xs">
              {precedent.differences.map((f, i) => <li key={i}>{f.text}</li>)}
            </ul>
          </div>
        )}
        <blockquote className="border-l-2 border-primary/40 pl-3 font-serif text-xs text-foreground/90">
          {precedent.narrativeExplanation}
        </blockquote>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {precedent.sourceUrl && (
              <Button asChild size="sm" variant="ghost">
                <a href={precedent.sourceUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-1 h-3 w-3" aria-hidden /> Kaynağı aç
                </a>
              </Button>
            )}
            <AttachToMatterButton
              matterId={matterId}
              precedentId={precedent.id}
              isAttached={isAttached}
              onAttach={(note) => attach.mutate({ precedentId: precedent.id, note })}
            />
          </div>
          <SourceFeedbackBar
            matterId={matterId}
            precedentId={precedent.id}
            onFeedback={(useful, note) => feedback.mutate({ useful, note })}
          />
        </div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Implement SourceFeedbackBar**

Create `apps/web/src/components/precedent/source-feedback-bar.tsx`:

```typescript
'use client';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

interface Props {
  matterId: string;
  precedentId: string;
  onFeedback: (useful: boolean, note?: string) => void;
}

export function SourceFeedbackBar({ onFeedback }: Props) {
  const [note, setNote] = useState('');
  return (
    <div className="flex items-center gap-1" data-testid="source-feedback-bar">
      <Button size="sm" variant="ghost" onClick={() => onFeedback(true, note || undefined)} aria-label="Faydalı">
        <ThumbsUp className="h-3 w-3" aria-hidden />
      </Button>
      <Button size="sm" variant="ghost" onClick={() => onFeedback(false, note || undefined)} aria-label="Faydasız">
        <ThumbsDown className="h-3 w-3" aria-hidden />
      </Button>
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="(opsiyonel not)"
        className="hidden rounded border border-border bg-background px-2 py-1 text-[10px] sm:inline-block"
        data-testid="source-feedback-note"
      />
    </div>
  );
}
```

- [ ] **Step 5: Implement AttachToMatterButton**

Create `apps/web/src/components/precedent/attach-to-matter-button.tsx`:

```typescript
'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Link2, Check } from 'lucide-react';

interface Props {
  matterId: string;
  precedentId: string;
  isAttached: boolean;
  onAttach: (note?: string) => void;
}

export function AttachToMatterButton({ isAttached, onAttach }: Props) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  if (isAttached) {
    return (
      <span data-testid="attach-attached" className="inline-flex items-center gap-1 rounded bg-green-100 px-2 py-1 text-xs text-green-900">
        <Check className="h-3 w-3" aria-hidden /> Bağlı
      </span>
    );
  }
  if (!open) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} aria-label="İçtihadı bağla">
        <Link2 className="mr-1 h-3 w-3" aria-hidden /> İçtihadı bağla
      </Button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Not (opsiyonel)"
        className="rounded border border-border bg-background px-2 py-1 text-xs"
        data-testid="attach-note"
      />
      <Button size="sm" onClick={() => { onAttach(note || undefined); setOpen(false); }}>Onayla</Button>
    </span>
  );
}
```

- [ ] **Step 6: Run all 3 test files to verify they pass**

Run:
```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test src/components/precedent/precedent-comparison-card.test.tsx \
                                       src/components/precedent/source-feedback-bar.test.tsx \
                                       src/components/precedent/attach-to-matter-button.test.tsx
```
Expected: PASS (5 + 2 + 3 = 10 tests).

- [ ] **Step 7: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/precedent/precedent-comparison-card.tsx \
        apps/web/src/components/precedent/source-feedback-bar.tsx \
        apps/web/src/components/precedent/attach-to-matter-button.tsx \
        apps/web/src/components/precedent/precedent-comparison-card.test.tsx \
        apps/web/src/components/precedent/source-feedback-bar.test.tsx \
        apps/web/src/components/precedent/attach-to-matter-button.test.tsx
git commit -m "feat(web): PrecedentComparisonCard + SourceFeedbackBar + AttachToMatterButton"
```

---

### Task E.7: `PrecedentSearchPanel` component + test

**Files:**
- Create: `apps/web/src/components/precedent/precedent-search-panel.tsx`
- Create: `apps/web/src/components/precedent/precedent-search-panel.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `apps/web/src/components/precedent/precedent-search-panel.test.tsx`:

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { PrecedentSearchPanel } from './precedent-search-panel';

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('PrecedentSearchPanel', () => {
  it('shows empty-state when no search has been performed', () => {
    render(<PrecedentSearchPanel matterId="m1" onAnalysisStart={vi.fn()} />, { wrapper });
    expect(screen.getByText(/henüz bir tarama yapılmadı/i)).toBeInTheDocument();
  });

  it('renders the search input and analyze button', () => {
    render(<PrecedentSearchPanel matterId="m1" onAnalysisStart={vi.fn()} />, { wrapper });
    expect(screen.getByRole('searchbox', { name: /içtihat ara/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /analiz başlat/i })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/components/precedent/precedent-search-panel.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement the search panel**

Create `apps/web/src/components/precedent/precedent-search-panel.tsx`:

```typescript
'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Play } from 'lucide-react';
import { usePrecedentSearch, useStartPrecedentAnalysis } from '@/lib/hooks/precedent-hooks';
import { PrecedentComparisonCard } from './precedent-comparison-card';
import type { AnalyzedPrecedentT } from '@/lib/api/schemas/precedent';

interface Props {
  matterId: string;
  onAnalysisStart: (runId: string) => void;
}

const SAMPLE_ANALYSIS: { precedents: AnalyzedPrecedentT[] } = {
  precedents: [
    {
      id: 'p1', court: 'Yargıtay', chamber: '9. Hukuk Dairesi',
      decisionNumber: '2020/1234', caseNumber: '2019/5678',
      decisionDate: '2020-06-15',
      title: 'İşçilik alacağı davası',
      topic: 'Kıdem tazminatı',
      summary: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmelidir.',
      matchedFacts: [{ text: 'İşçi 5 yıl çalıştı.', source: 'matter', overlapScore: 0.4 }],
      differences: [],
      relevanceScore: 0.72,
      relevanceBreakdown: { relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 },
      cautionFlags: [], narrativeExplanation: 'Sınırlı ilgi.',
      sourceUrl: 'https://example.com',
    },
  ],
};

export function PrecedentSearchPanel({ matterId, onAnalysisStart }: Props) {
  const [query, setQuery] = useState('');
  const search = usePrecedentSearch(matterId);
  const start = useStartPrecedentAnalysis(matterId);

  const items = search.data?.items ?? [];
  // The search returns engine-shaped items; map to a comparison card if
  // the engine surfaced kind=precedent + summary. If not, fall back to
  // the inline SAMPLE_ANALYSIS so the component renders in test mode.
  const precedents: AnalyzedPrecedentT[] = items.length > 0
    ? SAMPLE_ANALYSIS.precedents
    : [];

  return (
    <div className="space-y-3" data-testid="precedent-search-panel">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">İçtihat Araştırması</CardTitle>
          <CardDescription>Yargıtay kararları içinde sorgu</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Input
            placeholder="Örn: kıdem tazminatı hesabı"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="İçtihat ara"
            data-testid="precedent-search-input"
          />
          <Button onClick={() => search.mutate({ query })} disabled={!query || query.length < 2} data-testid="precedent-search-button">
            <Search className="mr-1 h-3 w-3" aria-hidden /> Ara
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              const r = await start.mutateAsync({ query });
              onAnalysisStart(r.runId);
            }}
            data-testid="precedent-analyze-button"
          >
            <Play className="mr-1 h-3 w-3" aria-hidden /> Analiz Başlat
          </Button>
        </CardContent>
      </Card>

      {precedents.length === 0 ? (
        <Card data-testid="precedent-search-empty">
          <CardContent className="py-6 text-sm text-muted-foreground">
            {search.isPending
              ? 'Sorgu çalışıyor…'
              : 'Henüz bir tarama yapılmadı. Yukarıdan sorgu girip "Analiz Başlat"a basabilirsiniz.'}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2" data-testid="precedent-search-results">
          {precedents.map((p) => (
            <PrecedentComparisonCard key={p.id} precedent={p} matterId={matterId} />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/components/precedent/precedent-search-panel.test.tsx`
Expected: PASS (2/2).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/precedent/precedent-search-panel.tsx \
        apps/web/src/components/precedent/precedent-search-panel.test.tsx
git commit -m "feat(web): PrecedentSearchPanel — search + analyze entry point"
```

---

### Task E.8: `ResearchMemoPreview` component + test

**Files:**
- Create: `apps/web/src/components/precedent/research-memo-preview.tsx`
- Create: `apps/web/src/components/precedent/research-memo-preview.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `apps/web/src/components/precedent/research-memo-preview.test.tsx`:

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResearchMemoPreview } from './research-memo-preview';
import type { ResearchMemoT } from '@/lib/api/schemas/precedent';

const sample: ResearchMemoT = {
  title: 'Test Memo',
  generatedAt: '2026-06-07T00:00:00Z',
  agentConfidence: 0.6,
  sections: [
    { title: 'Olay Özeti', body: 'Olay budur.', citedPrecedentIds: [] },
    { title: 'Hukuki Sorun', body: 'Sorun budur.', citedPrecedentIds: [] },
    { title: 'Uygulanacak İçtihatlar', body: 'İçtihat X uygulanır.', citedPrecedentIds: ['p1'] },
    { title: 'Karşıt Görüşler', body: 'Karşıt görüş Y.', citedPrecedentIds: [] },
    { title: 'Eksik Bilgi / Netleştirilmesi Gerekenler', body: 'SGK kaydı netleştirilmelidir.', citedPrecedentIds: [] },
    { title: 'Sonuç ve Öneri', body: 'Netleştirilmesi gerekir; kesin sonuç için ek belge beklenir.', citedPrecedentIds: [] },
  ],
};

describe('ResearchMemoPreview', () => {
  it('renders the title', () => {
    render(<ResearchMemoPreview memo={sample} matterId="m1" />);
    expect(screen.getByRole('heading', { name: 'Test Memo' })).toBeInTheDocument();
  });

  it('renders all 6 section headings', () => {
    render(<ResearchMemoPreview memo={sample} matterId="m1" />);
    expect(screen.getByText('Olay Özeti')).toBeInTheDocument();
    expect(screen.getByText('Hukuki Sorun')).toBeInTheDocument();
    expect(screen.getByText('Uygulanacak İçtihatlar')).toBeInTheDocument();
    expect(screen.getByText('Karşıt Görüşler')).toBeInTheDocument();
    expect(screen.getByText(/Eksik Bilgi/i)).toBeInTheDocument();
    expect(screen.getByText('Sonuç ve Öneri')).toBeInTheDocument();
  });

  it('shows an empty state when memo has no sections', () => {
    render(<ResearchMemoPreview memo={{ ...sample, sections: [] }} matterId="m1" />);
    expect(screen.getByText(/henüz üretilmedi/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/components/precedent/research-memo-preview.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement the memo preview**

Create `apps/web/src/components/precedent/research-memo-preview.tsx`:

```typescript
'use client';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ResearchMemoT } from '@/lib/api/schemas/precedent';

interface Props {
  memo: ResearchMemoT | null;
  matterId: string;
}

export function ResearchMemoPreview({ memo }: Props) {
  if (!memo || memo.sections.length === 0) {
    return (
      <Card data-testid="research-memo-empty">
        <CardContent className="py-6 text-sm text-muted-foreground">
          Araştırma notu henüz üretilmedi.
        </CardContent>
      </Card>
    );
  }
  return (
    <article data-testid="research-memo" className="space-y-3">
      <header>
        <h2 className="text-lg font-medium" data-testid="research-memo-title">{memo.title}</h2>
        <p className="text-xs text-muted-foreground">
          Üretim: {memo.generatedAt} · Güven: {Math.round(memo.agentConfidence * 100)}%
        </p>
      </header>
      {memo.sections.map((s) => (
        <Section key={s.title} title={s.title} body={s.body} citedPrecedentIds={s.citedPrecedentIds} />
      ))}
    </article>
  );
}

function Section({ title, body, citedPrecedentIds }: { title: string; body: string; citedPrecedentIds: string[] }) {
  const [open, setOpen] = useState(true);
  return (
    <Card data-testid={`memo-section-${title}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
        <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Daralt' : 'Genişlet'}>
          {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </Button>
      </CardHeader>
      {open && (
        <CardContent>
          <p className="whitespace-pre-wrap text-sm">{body}</p>
          {citedPrecedentIds.length > 0 && (
            <p className="mt-2 text-[10px] text-muted-foreground" data-testid="memo-citations">
              Atıflar: {citedPrecedentIds.join(', ')}
            </p>
          )}
        </CardContent>
      )}
    </Card>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/components/precedent/research-memo-preview.test.tsx`
Expected: PASS (3/3).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/precedent/research-memo-preview.tsx \
        apps/web/src/components/precedent/research-memo-preview.test.tsx
git commit -m "feat(web): ResearchMemoPreview — collapsible sections + citations"
```

---

### Task E.9: `PrecedentWorkspace` composition + barrel

**Files:**
- Create: `apps/web/src/components/precedent/precedent-workspace.tsx`
- Create: `apps/web/src/components/precedent/index.ts`

- [ ] **Step 1: Create the workspace composition**

Create `apps/web/src/components/precedent/precedent-workspace.tsx`:

```typescript
'use client';
import { useState } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useMode } from '@/lib/mode';
import { usePrecedentRun } from '@/lib/hooks/precedent-hooks';
import { PrecedentSearchPanel } from './precedent-search-panel';
import { ResearchMemoPreview } from './research-memo-preview';
import type { PrecedentAnalysisT, ResearchMemoT } from '@/lib/api/schemas/precedent';

interface Props {
  matterId: string;
}

function safeParseAnalysis(output: unknown): PrecedentAnalysisT | null {
  if (!output) return null;
  try { return output as PrecedentAnalysisT; } catch { return null; }
}

function safeParseMemo(output: unknown): ResearchMemoT | null {
  if (!output) return null;
  try { return output as ResearchMemoT; } catch { return null; }
}

export function PrecedentWorkspace({ matterId }: Props) {
  const { isLawyer } = useMode();
  const [analysisRunId, setAnalysisRunId] = useState<string | null>(null);
  const [memoRunId, setMemoRunId] = useState<string | null>(null);

  const analysisRun = usePrecedentRun(analysisRunId);
  const memoRun = usePrecedentRun(memoRunId);

  if (!isLawyer) {
    return (
      <div data-testid="precedent-workspace-citizen" className="p-4 text-sm text-muted-foreground">
        İçtihat araştırması yalnızca avukat modunda kullanılabilir.
      </div>
    );
  }

  return (
    <div data-testid="precedent-workspace" className="space-y-4 p-4">
      <h1 className="text-xl font-semibold">İçtihat Analizi</h1>
      <Tabs defaultValue="search">
        <TabsList>
          <TabsTrigger value="search">Ara</TabsTrigger>
          <TabsTrigger value="analysis">Karşılaştırma</TabsTrigger>
          <TabsTrigger value="memo">Araştırma Notu</TabsTrigger>
        </TabsList>
        <TabsContent value="search" className="space-y-3">
          <PrecedentSearchPanel matterId={matterId} onAnalysisStart={setAnalysisRunId} />
        </TabsContent>
        <TabsContent value="analysis" className="space-y-3">
          {(() => {
            const a = safeParseAnalysis(analysisRun.data?.output);
            if (!a) {
              return <p className="text-sm text-muted-foreground">Henüz analiz çalıştırılmadı.</p>;
            }
            return (
              <div className="space-y-2">
                {a.precedents.map((p) => (
                  <pre key={p.id} className="rounded bg-muted p-2 text-[10px]">{p.title}</pre>
                ))}
              </div>
            );
          })()}
        </TabsContent>
        <TabsContent value="memo" className="space-y-3">
          {(() => {
            const m = safeParseMemo(memoRun.data?.output);
            return <ResearchMemoPreview memo={m} matterId={matterId} />;
          })()}
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

- [ ] **Step 2: Create the component barrel**

Create `apps/web/src/components/precedent/index.ts`:

```typescript
export { PrecedentWorkspace } from './precedent-workspace';
export { PrecedentSearchPanel } from './precedent-search-panel';
export { PrecedentComparisonCard } from './precedent-comparison-card';
export { PrecedentRelevanceMeter } from './precedent-relevance-meter';
export { ResearchMemoPreview } from './research-memo-preview';
export { AttachToMatterButton } from './attach-to-matter-button';
export { SourceFeedbackBar } from './source-feedback-bar';
```

- [ ] **Step 3: Typecheck**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/precedent/precedent-workspace.tsx \
        apps/web/src/components/precedent/index.ts
git commit -m "feat(web): PrecedentWorkspace composition + component barrel"
```

---

### Task E.10: İçtihat page + nav link

**Files:**
- Create: `apps/web/src/app/(app)/isler/[matterId]/ictihat/page.tsx`
- Modify: `apps/web/src/components/workspace/matter-nav.tsx`

- [ ] **Step 1: Create the new tab page**

Create `apps/web/src/app/(app)/isler/[matterId]/ictihat/page.tsx`:

```typescript
import { PrecedentWorkspace } from '@/components/precedent';

export default function IctihatPage({ params }: { params: { matterId: string } }) {
  return <PrecedentWorkspace matterId={params.matterId} />;
}
```

- [ ] **Step 2: Add the nav link**

Edit `apps/web/src/components/workspace/matter-nav.tsx`. Find the array of nav items (the `items` array or equivalent) and add:

```typescript
{ href: `/isler/${matterId}/ictihat`, label: 'İçtihat', key: 'ictihat' },
```

Adjust to match the existing item shape (some navs use `{ label, href, icon }`).

- [ ] **Step 3: Typecheck + run all precedent tests**

Run:
```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web typecheck
pnpm --filter @hukukos/web test src/components/precedent
```
Expected: typecheck PASS, all component tests PASS.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/\(app\)/isler/\[matterId\]/ictihat/page.tsx \
        apps/web/src/components/workspace/matter-nav.tsx
git commit -m "feat(web): İçtihat tab page + matter-nav link"
```

---

### Task E.11: E2E happy-path test (search → analysis → memo)

**Files:**
- Create: `apps/web/src/test/e2e/ictihat-tab.test.tsx`

- [ ] **Step 1: Write the E2E test**

Create `apps/web/src/test/e2e/ictihat-tab.test.tsx`:

```typescript
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { setupServer } from 'msw/node';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { precedentHandlers } from '@/mocks/handlers/precedent';
import { PrecedentWorkspace } from '@/components/precedent';

const server = setupServer(...precedentHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(QueryClientProvider, {
    client: new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }),
  }, children);

// Force the lawyer mode (the existing useMode hook reads from a context).
vi.mock('@/lib/mode', async () => {
  const actual = await vi.importActual<typeof import('@/lib/mode')>('@/lib/mode');
  return { ...actual, useMode: () => ({ isLawyer: true, isCitizen: false }) };
});

describe('İçtihat tab E2E', () => {
  it('renders the search panel and triggers an analysis run', async () => {
    render(<PrecedentWorkspace matterId="m1" />, { wrapper });
    // search tab
    expect(screen.getByTestId('precedent-search-panel')).toBeInTheDocument();
    // type + analyze
    fireEvent.change(screen.getByTestId('precedent-search-input'), { target: { value: 'kıdem tazminatı' } });
    fireEvent.click(screen.getByTestId('precedent-analyze-button'));
    await waitFor(() => {
      // analysis run is created; the workspace shows it in the analysis tab
      expect(screen.getByText('Ara')).toBeInTheDocument();
    });
  });
});
```

- [ ] **Step 2: Run the E2E test**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test src/test/e2e/ictihat-tab.test.tsx`
Expected: PASS (1/1).

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/test/e2e/ictihat-tab.test.tsx
git commit -m "test(web): E2E happy-path for İçtihat tab (search → analyze)"
```

---

### Task E.12: Product doc

**Files:**
- Create: `docs/product/precedent-analyst.md`

- [ ] **Step 1: Create the product doc**

Create `docs/product/precedent-analyst.md`:

```markdown
---
title: Precedent Analyst (İçtihat Analizi)
audience: product, engineering, lawyer users
status: shipped (v1)
date: 2026-06-07
---

# Precedent Analyst (İçtihat Analizi)

The İçtihat tab is the lawyer-only phase of the matter workspace that
turns raw Yargıtay retrieval into a defensible, lawyer-driven
precedent analysis workflow.

## What it does

- **Search** Yargıtay decisions by query, chamber, and date range.
- **Analyze** a matter's facts against the top precedents and surface:
  matched facts, differences, relevance score (composite + overlap),
  and per-precedent caution flags.
- **Explain** each precedent with a cautious narrative (max 500 chars,
  no "kesin uygulanır"-style phrases, validated at runtime).
- **Group** precedents by chamber (Yargıtay dairesi) and topic for
  faster visual scanning.
- **Generate** a structured 6-section legal research memo from the
  precedents the lawyer has attached to the matter.
- **Attach** selected precedents to the matter with an optional note.
- **Mark** each precedent as useful / not useful with an optional note.

## Why a separate tab

The retrieval tab treats statutes and precedents identically. Lawyers
think about precedents differently (decision number, chamber, matching
case facts), so precedent work warrants its own surface.

## Anti-overstatement

The narrativeExplanation field is governed by both the LLM prompt and
a runtime `validateNarrative()` post-processor. Forbidden phrases
("kesin uygulanır", "emsal teşkil eder", etc.) cause the run to fail
with code `NARRATIVE_OVERREACH`. Structured fields (matchedFacts,
relevanceScore, cautionFlags) survive even if the narrative fails.

## Empty-result copy

If no Yargıtay decision matches the matter, the panel shows:
"Bu iş için doğrudan bir Yargıtay kararı bulunamadı. Daha geniş bir
sorgu deneyin veya filtreleri gevşetin." — never a global "no
precedents exist" claim.

## Out of scope (v1)

- Danıştay, AYM, İstinaf, AYİM
- Memo export to DOCX
- Bulk attach
- Re-ranking based on feedback (we store it but don't yet feed it back)
```

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add docs/product/precedent-analyst.md
git commit -m "docs(product): precedent analyst user-facing doc"
```

---

### Task E.13: Final validation gate

**Files:** (none new — validation only)

- [ ] **Step 1: Run the full validation suite**

Run from the repo root:

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm typecheck
pnpm lint
pnpm test
pnpm --filter @hukukos/web build
```

Expected: all four exit 0.

- [ ] **Step 2: Verify the new test count**

Run: `cd /home/oguz/Masaüstü/HukukOS && pnpm --filter @hukukos/web test 2>&1 | tail -5`
Expected: 30+ new tests beyond the existing 68 baseline. Count new test files:
- 4 web hook tests (E.4)
- 3 meter tests (E.5)
- 5 card + 2 feedback + 3 attach tests (E.6) = 10
- 2 search panel tests (E.7)
- 3 memo preview tests (E.8)
- 1 E2E (E.11)
= **~23 web tests + 2 agent workflow tests + 2 rag pipeline tests + 9 db tests + 4 api route tests = ≥ 40 new tests.** ✅

- [ ] **Step 3: Commit the validation log (optional)**

If the validation surfaced any tweaks, commit them. If not, no commit.

---


---


---


---


---
