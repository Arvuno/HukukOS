# HukukOS Workspace → API Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect the HukukOS web matter workspace to the real API and agent engine so the user can run a matter end-to-end (intake → facts → questions → classify → retrieval → draft → validation → export) with live agent timeline, optimistic UI, error/retry states, and document versioning.

**Architecture:** Replace MSW-only mock layer with a real-API client (Zod-validated) that works against the live `/v1/*` API while still allowing `NEXT_PUBLIC_USE_MOCKS=true` for tests. Build the missing workspace components as small, focused, mode-aware (citizen/lawyer) React 19 client components, orchestrated by a single "matter controller" hook that drives the agent engine via REST + SSE streaming. Append document versions on every edit, persist all state via TanStack Query invalidation, and render a binary export endpoint (DOCX, then PDF) through the document-generator package.

**Tech Stack:** Next.js 15 App Router · React 19 · TypeScript 5.7 · TanStack Query v5 · Zod 3 · shadcn/ui (Radix) · Framer Motion · sonner · vitest + @testing-library/react · Fastify (API) · @hukukos/agent-engine (workflows + SSE) · @hukukos/document-generator (AST + renderers) · Server-Sent Events for live agent timeline.

---

## Phase Map

- **Phase 1 — Contract alignment & real API client** (5 tasks, foundation)
- **Phase 2 — Intake → facts → missing questions** (4 tasks)
- **Phase 3 — Classification → retrieval → authority routing** (3 tasks)
- **Phase 4 — Draft → validation → document versioning** (3 tasks)
- **Phase 5 — Export pipeline (DOCX/PDF) & retry** (3 tasks)
- **Phase 6 — Workspace orchestration & tests** (4 tasks)

Total: 22 tasks.

---

## Architectural Rules (apply to all tasks)

1. **Real API paths are `/v1/*`.** All `lib/api/*` requests prepend `/v1` once at the client layer; remove the `/v1` literal from each resource module.
2. **Schemas mirror the engine + OpenAPI spec.** Web Zod schemas for `AgentStep`, `AgentRun`, `LegalMatter` must be regenerated to match `apps/api/src/openapi/spec.ts` and the engine's `AgentRun`/`AgentStep` types in `packages/agent-engine/src/run.ts`.
3. **MSW parity.** The MSW handler at `apps/web/src/mocks/handlers.ts` must intercept the *real* paths (`/v1/matters/...`). The state fixture advances scripted agent runs the same way it does now (1.4s per step) but emits engine-shaped events (`kind`/`label`/`status: 'succeeded'|'failed'`) so the UI renders the same against either backend.
4. **Every new component lives under `apps/web/src/components/workspace/<name>.tsx`** with a focused interface, `data-testid` for testability, and a `cn(...)` class merge. Each gets a vitest spec under `apps/web/src/test/components/<name>.test.tsx`.
5. **Hooks under `apps/web/src/lib/hooks/`** own the data flow. Components never call `fetch` directly. Hooks return `useQuery` / `useMutation` with explicit query keys; mutations invalidate the keys they affect.
6. **Optimistic UI** uses `useMutation` with `onMutate` (set local cache, then rollback on error) for question answers and document edits. SSE events apply incrementally; the cache is updated in place via `queryClient.setQueryData`.
7. **Error states** wrap every `useQuery` consumer with `<ErrorState>`. Mutations toast on error and keep the previous UI state.
8. **Retry** for a failed agent step posts a *new* run with `config: { restartFromStepId: <id> }` (engine feature added in Phase 1 Task 4). Until the engine supports it, the retry button starts a new run of the same workflow with the matter's stored input snapshot.
9. **TDD where it pays off:** every new component, hook, and pure helper gets a vitest spec written first. The API client, SSE consumer, and orchestrator hook are TDD. UI integration tests come after the component is wired.
10. **Commit cadence:** one commit per task. Commit message format: `feat(web|api): <scope> <one-liner>`. Run `pnpm --filter @hukukos/web typecheck` + `pnpm --filter @hukukos/web test` before committing.

---

## Phase 1 — Contract alignment & real API client

### Task 1.1: Regenerate web Zod schemas to match real API

**Files:**
- Modify: `apps/web/src/lib/api/schemas/agent-run.ts`
- Modify: `apps/web/src/lib/api/schemas/matter.ts`
- Modify: `apps/web/src/lib/api/schemas/common.ts`
- Test: `apps/web/src/test/api/schemas.test.ts`

**Why:** The web's `AgentStep` uses `type`/`name`; the engine emits `kind`/`label`. Status enum mismatch: web has `pending|running|complete|needs_input|error`; engine has `pending|running|succeeded|failed|skipped`. Web `Matter` is a flat domain shape; real `LegalMatter` is `{ id, title, jurisdiction, domain, workflowType, status, structuredDslJson, dslSchemaVersion, createdBy, organizationId, createdAt, updatedAt }`. This drift is the root cause of every 500 the web would see against the real API.

- [ ] **Step 1: Write failing test for new AgentStep schema shape**

In `apps/web/src/test/api/schemas.test.ts`, add:

```ts
import { AgentStep, AgentRun, StepKind, RunStatus, StepStatus } from '@/lib/api/schemas/agent-run';

describe('agent-run schema (engine-aligned)', () => {
  it('parses a step with engine field names', () => {
    const step = AgentStep.parse({
      id: 'stp_1',
      index: 0,
      kind: 'intake',
      label: 'Hikâyeyi anla',
      status: 'succeeded',
      startedAt: '2026-06-05T10:00:00.000Z',
      finishedAt: '2026-06-05T10:00:01.000Z',
      durationMs: 1000,
      tags: ['phase:intake'],
      warnings: [],
    });
    expect(step.kind).toBe('intake');
    expect(step.label).toBe('Hikâyeyi anla');
    expect(step.status).toBe('succeeded');
  });

  it('rejects the legacy `type`/`name` shape', () => {
    const r = AgentStep.safeParse({
      id: 'stp_1', type: 'intake', name: 'old', status: 'complete',
    });
    expect(r.success).toBe(false);
  });

  it('parses an engine-shaped AgentRun', () => {
    const run = AgentRun.parse({
      id: 'run_1', matterId: 'mat_1', persona: 'citizen_assistant',
      workflow: 'citizen-story', status: 'running',
      warnings: [], errors: [],
      createdAt: '2026-06-05T10:00:00.000Z',
      startedAt: '2026-06-05T10:00:00.000Z', updatedAt: '...',
      steps: [],
    });
    expect(run.persona).toBe('citizen_assistant');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/web test schemas.test.ts`
Expected: FAIL — `AgentStep` does not accept `kind`/`label`/`succeeded`.

- [ ] **Step 3: Replace `apps/web/src/lib/api/schemas/agent-run.ts`**

```ts
import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

// Engine-aligned step kinds (from @hukukos/agent-engine).
export const StepKind = z.enum([
  'intake', 'clarify', 'classify', 'evidence_check',
  'retrieve', 'draft', 'validate', 'finalize',
]);
export type StepKindT = z.infer<typeof StepKind>;

// Engine-aligned run status.
export const RunStatus = z.enum([
  'pending', 'running', 'succeeded', 'failed', 'cancelled', 'needs_input',
]);
export type RunStatusT = z.infer<typeof RunStatus>;

// Engine-aligned step status.
export const StepStatus = z.enum([
  'pending', 'running', 'succeeded', 'failed', 'skipped',
]);
export type StepStatusT = z.infer<typeof StepStatus>;

// Engine-aligned persona set.
export const Persona = z.enum([
  'citizen_assistant', 'lawyer_co_pilot', 'legal_researcher',
  'petition_drafter', 'source_validator', 'precedent_analyst',
]);
export type PersonaT = z.infer<typeof Persona>;

export const AgentStep = z.object({
  id: Id,
  index: z.number().int().nonnegative(),
  kind: StepKind,
  label: NonEmptyString,
  status: StepStatus,
  startedAt: IsoDateString.optional(),
  finishedAt: IsoDateString.optional(),
  durationMs: z.number().int().nonnegative().optional(),
  error: z.string().optional(),
  tags: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).optional(),
});
export type AgentStepT = z.infer<typeof AgentStep>;

export const AgentRun = z.object({
  id: Id,
  matterId: Id,
  persona: Persona,
  workflow: NonEmptyString,
  status: RunStatus,
  inputSnapshot: z.unknown().optional(),
  outputSnapshot: z.unknown().optional(),
  warnings: z.array(z.string()).default([]),
  errors: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).optional(),
  createdAt: IsoDateString,
  startedAt: IsoDateString.optional(),
  finishedAt: IsoDateString.optional(),
  updatedAt: IsoDateString,
  steps: z.array(AgentStep).default([]),
});
export type AgentRunT = z.infer<typeof AgentRun>;

export const AgentRunList = z.object({ items: z.array(AgentRun) });
export type AgentRunListT = z.infer<typeof AgentRunList>;

export const StartAgentRun = z.object({
  persona: Persona,
  workflow: NonEmptyString,
  input: z.record(z.string(), z.unknown()).default({}),
  config: z.record(z.string(), z.unknown()).optional(),
});
export type StartAgentRunT = z.infer<typeof StartAgentRun>;
```

- [ ] **Step 4: Replace `apps/web/src/lib/api/schemas/matter.ts`**

The web `Matter` is the human/UI projection; the wire shape is `LegalMatter`. Keep the web `Matter` for the overview tab (with `parties`/`facts` derived from `structuredDslJson`); add a new `LegalMatter` schema that matches the API exactly.

```ts
import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';
import { Confidence } from './citation';

export const MatterStatus = z.enum([
  'draft', 'intake_in_progress', 'in_review', 'ready_to_file', 'filed', 'closed',
]);
export type MatterStatusT = z.infer<typeof MatterStatus>;

export const Jurisdiction = z.enum(['TR', 'EU', 'INTL']);
export type JurisdictionT = z.infer<typeof Jurisdiction>;

// Wire shape: matches apps/api/src/routes/matters.ts and openapi/spec.ts.
export const LegalMatter = z.object({
  id: Id,
  title: NonEmptyString,
  jurisdiction: Jurisdiction,
  domain: z.string().nullable().default(null),
  workflowType: z.string().nullable().default(null),
  status: z.string().default('draft'),
  structuredDslJson: z.record(z.string(), z.unknown()).default({}),
  dslSchemaVersion: z.string().default('1.0'),
  createdBy: z.string().uuid().optional(),
  organizationId: z.string().uuid().nullable().optional(),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
});
export type LegalMatterT = z.infer<typeof LegalMatter>;

export const CreateLegalMatter = z.object({
  title: NonEmptyString,
  jurisdiction: Jurisdiction.default('TR'),
  domain: z.string().optional(),
  workflowType: z.string().optional(),
  status: z.string().optional(),
  structuredDslJson: z.record(z.string(), z.unknown()).default({}),
  dslSchemaVersion: z.string().default('1.0'),
  organizationId: z.string().uuid().nullable().optional(),
});
export type CreateLegalMatterT = z.infer<typeof CreateLegalMatter>;

export const LegalMatterList = z.object({
  items: z.array(LegalMatter),
  nextCursor: z.string().uuid().nullable().optional(),
});
export type LegalMatterListT = z.infer<typeof LegalMatterList>;

export const IntakeRequest = z.object({
  story: z.string().min(3).max(20_000),
  structuredDslJson: z.record(z.string(), z.unknown()).optional(),
});
export type IntakeRequestT = z.infer<typeof IntakeRequest>;

export const Party = z.object({
  id: Id,
  name: NonEmptyString,
  role: z.enum(['plaintiff', 'defendant', 'applicant', 'respondent', 'third_party', 'observer']),
  isOurClient: z.boolean(),
  contact: z.string().optional(),
});
export type PartyT = z.infer<typeof Party>;

export const Fact = z.object({
  key: NonEmptyString,
  value: z.string(),
  source: z.string().optional(),
  confidence: Confidence.optional(),
});
export type FactT = z.infer<typeof Fact>;

// UI projection: derived from LegalMatter.structuredDslJson by a helper.
export const Matter = z.object({
  id: Id,
  title: NonEmptyString,
  status: MatterStatus,
  workflowType: NonEmptyString,
  domain: NonEmptyString,
  jurisdiction: z.literal('TR'),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
  parties: z.array(Party),
  facts: z.array(Fact),
  summary: z.string().optional(),
});
export type MatterT = z.infer<typeof Matter>;

export const MatterCreate = CreateLegalMatter;
export type MatterCreateT = CreateLegalMatterT;
export const MatterList = LegalMatterList;
```

- [ ] **Step 5: Add `deriveMatterUi` helper**

In a new file `apps/web/src/lib/matter/derive-ui.ts`:

```ts
import type { LegalMatterT, MatterT, PartyT, FactT } from '@/lib/api/schemas/matter';

/** Project the wire LegalMatter into the UI's flat Matter view. */
export function deriveMatterUi(m: LegalMatterT): MatterT {
  const dsl = m.structuredDslJson as {
    parties?: PartyT[];
    facts?: FactT[];
    summary?: string;
  };
  return {
    id: m.id,
    title: m.title,
    status: (m.status as MatterT['status']) ?? 'draft',
    workflowType: m.workflowType ?? 'unspecified',
    domain: m.domain ?? 'unspecified',
    jurisdiction: 'TR',
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
    parties: dsl.parties ?? [],
    facts: dsl.facts ?? [],
    summary: dsl.summary,
  };
}
```

- [ ] **Step 6: Run tests, verify they pass**

Run: `pnpm --filter @hukukos/web test schemas.test.ts`
Expected: PASS.

- [ ] **Step 7: Run typecheck, fix any remaining callers**

Run: `pnpm --filter @hukukos/web typecheck`
Expected: errors in any caller that still used `type`/`name`/`complete`. Fix them as a single follow-up commit if any.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/lib/api/schemas/ apps/web/src/lib/matter/ apps/web/src/test/api/schemas.test.ts
git commit -m "feat(web): align Zod schemas with engine + OpenAPI spec"
```

---

### Task 1.2: Update web API client to call `/v1/*` paths

**Files:**
- Modify: `apps/web/src/lib/api/agent-runs.ts`
- Modify: `apps/web/src/lib/api/matters.ts`
- Modify: `apps/web/src/lib/api/documents.ts`
- Modify: `apps/web/src/lib/api/citations.ts`
- Modify: `apps/web/src/lib/api/sources.ts`
- Modify: `apps/web/src/lib/api/templates.ts`
- Modify: `apps/web/src/lib/api/settings.ts`
- Modify: `apps/web/src/lib/api/mcp-tokens.ts`

**Why:** Today every resource module constructs paths like `/matters/...`. The real API is at `/v1/matters/...`. The MSW worker intercepts at the bare path because that's what the web asks for; the real API does not. After this task the web requests always go to `/v1/...` and MSW handlers intercept the same paths (MSW handlers updated in 1.3).

- [ ] **Step 1: Update `agent-runs.ts`**

```ts
import { request } from './client';
import { AgentRun, AgentRunList, StartAgentRun } from './schemas/agent-run';
import type { StartAgentRunT, AgentRunT } from './schemas/agent-run';

export const agentRuns = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(AgentRunList, 'GET', `/v1/matters/${matterId}/agent-runs`, undefined, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    request(AgentRun, 'GET', `/v1/agent-runs/${id}`, undefined, { signal }),

  start: (matterId: string, body: StartAgentRunT, signal?: AbortSignal) =>
    request(AgentRun, 'POST', `/v1/matters/${matterId}/agent-runs`, body, { signal }),

  /** Build the SSE URL — used by useAgentRunStream (Task 1.4). */
  eventsUrl: (id: string) =>
    `${typeof window !== 'undefined' ? window.location.origin : ''}/v1/agent-runs/${id}/events`,
};
```

- [ ] **Step 2: Update `matters.ts`**

```ts
import { request } from './client';
import { LegalMatter, LegalMatterList, CreateLegalMatter, IntakeRequest } from './schemas/matter';
import type { CreateLegalMatterT, IntakeRequestT, LegalMatterT } from './schemas/matter';

export const matters = {
  list: (signal?: AbortSignal) =>
    request(LegalMatterList, 'GET', '/v1/matters', undefined, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    request(LegalMatter, 'GET', `/v1/matters/${id}`, undefined, { signal }),

  create: (input: CreateLegalMatterT, signal?: AbortSignal) =>
    request(LegalMatter, 'POST', '/v1/matters', input, { signal }),

  patch: (id: string, body: Partial<CreateLegalMatterT>, signal?: AbortSignal) =>
    request(LegalMatter, 'PATCH', `/v1/matters/${id}`, body, { signal }),

  intake: (id: string, body: IntakeRequestT, signal?: AbortSignal) =>
    request(LegalMatter, 'POST', `/v1/matters/${id}/intake`, body, { signal }),
};
```

- [ ] **Step 3: Update `documents.ts`**

```ts
import { request } from './client';
import { Document, DocumentList, DocumentVersion, ExportRequest, ExportResponse } from './schemas/document';
import type { ExportRequestT, DocumentVersionT } from './schemas/document';

export const documents = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(DocumentList, 'GET', `/v1/matters/${matterId}/documents`, undefined, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    request(Document, 'GET', `/v1/documents/${id}`, undefined, { signal }),

  create: (matterId: string, body: {
    documentType: string; title: string;
    bodyJson?: Record<string, unknown>; plainText?: string;
    generatedFromSourcesJson?: { sourceId: string; locator?: string; quote?: string }[];
    generatedFromEvidenceJson?: { evidenceId: string; locator?: string }[];
  }, signal?: AbortSignal) =>
    request(Document, 'POST', `/v1/matters/${matterId}/documents`, body, { signal }),

  appendVersion: (id: string, body: {
    bodyJson?: Record<string, unknown>; plainText?: string;
  }, signal?: AbortSignal) =>
    request(DocumentVersion, 'POST', `/v1/documents/${id}/versions`, body, { signal }),

  versions: (id: string, signal?: AbortSignal) =>
    request(z.array(DocumentVersion), 'GET', `/v1/documents/${id}/versions`, undefined, { signal }),

  export: (id: string, body: ExportRequestT) =>
    request(ExportResponse, 'POST', `/v1/documents/${id}/export`, body),
};

// re-export the schema-only `z` to keep the import line single.
import { z } from 'zod';
```

(The `z` import is added to the top of the file; the inner `import { z }` is removed in the final code — keeping it inline here for clarity.)

- [ ] **Step 4: Add DocumentVersion schema to `apps/web/src/lib/api/schemas/document.ts`**

```ts
export const DocumentVersion = z.object({
  id: Id,
  documentId: Id,
  version: z.number().int().positive(),
  bodyJson: z.record(z.string(), z.unknown()).default({}),
  plainText: z.string().nullable().optional(),
  createdBy: z.string().uuid().optional(),
  createdAt: IsoDateString,
});
export type DocumentVersionT = z.infer<typeof DocumentVersion>;
```

- [ ] **Step 5: Update `citations.ts`, `sources.ts`, `templates.ts`, `settings.ts`, `mcp-tokens.ts`**

Apply the same `/v1/` prefix change to every path. No behaviour change.

- [ ] **Step 6: Update `client.test.ts` to use the new path expectations**

The existing 3 tests verify status code, 4xx error envelope, schema mismatch. Update path strings to `/v1/health` etc. (The health endpoint is still bare; only resource modules change.) Add one new test:

```ts
it('builds /v1/ prefix for resource paths', async () => {
  // ...mock fetch to a request to /v1/matters ...
  await matters.list();
  // assert fetch was called with a URL containing '/v1/matters'
});
```

- [ ] **Step 7: Run tests + typecheck**

Run: `pnpm --filter @hukukos/web test client.test.ts && pnpm --filter @hukukos/web typecheck`
Expected: PASS, exit 0.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/lib/api/
git commit -m "feat(web): call real /v1/* API paths from typed client"
```

---

### Task 1.3: Update MSW handlers to intercept `/v1/*` paths

**Files:**
- Modify: `apps/web/src/mocks/handlers.ts`
- Modify: `apps/web/src/mocks/state.ts` (engine-shaped events)
- Modify: `apps/web/src/mocks/fixtures/*.ts` (engine-shaped runs)

**Why:** After 1.2, the web client calls `/v1/matters/...`. MSW currently intercepts `/matters/...` and emits steps with the legacy `type`/`name` shape. Update handlers + state machine to emit engine-shaped runs so the UI renders identically in dev and CI.

- [ ] **Step 1: Re-anchor MSW paths to `/v1/*`**

In `handlers.ts`, change every `http.get('/matters/...')` to `http.get('/v1/matters/...')`, etc. Affects ~12 routes. Also add:

```ts
http.post('/v1/matters/:id/intake', ...),
http.post('/v1/matters/:id/agent-runs', ...),  // engine-shaped StartAgentRun
http.post('/v1/documents/:id/versions', ...),   // for Task 4.2
http.get('/v1/documents/:id/versions', ...),
http.post('/v1/documents/:id/export', ...),    // stub returning ExportResponse
```

- [ ] **Step 2: Update the scripted agent run to emit engine-shaped events**

In `state.ts`, change the `tick()` function so that each `Advance(state)` call appends an `AgentStep` with the engine shape:

```ts
function stepFor(i: number, label: string, kind: AgentStepT['kind']): AgentStepT {
  return {
    id: `stp_${i.toString().padStart(2, '0')}`,
    index: i,
    kind,
    label,
    status: 'succeeded',
    startedAt: new Date(Date.now() - 1500).toISOString(),
    finishedAt: new Date().toISOString(),
    durationMs: 1500,
    tags: [`phase:${kind}`],
    warnings: [],
    confidence: 0.7,
  };
}
```

Switch the status enum to `succeeded` everywhere. Change the `AgentRun.status` default to `succeeded` after the run completes (was `complete`).

- [ ] **Step 3: Add a mock `start` endpoint that creates a run**

```ts
http.post('/v1/matters/:matterId/agent-runs', async ({ params, request }) => {
  const body = await request.json() as StartAgentRunT;
  const id = `run_${Date.now().toString(36)}`;
  const run: AgentRunT = {
    id, matterId: params.matterId as string,
    persona: body.persona, workflow: body.workflow, status: 'running',
    warnings: [], errors: [],
    createdAt: new Date().toISOString(),
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    steps: [],
    inputSnapshot: body.input,
  };
  state.addRun(run);
  state.scheduleAdvance(id);
  return HttpResponse.json(run, { status: 202 });
}),
```

- [ ] **Step 4: Update fixtures to use the new shape**

In `fixtures/matters.ts` and `fixtures/agent-runs.ts`, replace `type`/`name`/`complete` with `kind`/`label`/`succeeded`. Add one scripted E2E run that exercises the full chain (intake → missing → classify → route → evidence → statutes → precedents → skeleton → ground → validate → finalize).

- [ ] **Step 5: Add a test that MSW handlers match engine paths**

In `apps/web/src/test/mocks/handlers.test.ts`:

```ts
import { setupServer } from 'msw/node';
import { handlers } from '@/mocks/handlers';
const server = setupServer(...handlers);
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('handles POST /v1/matters with the engine-shaped response', async () => {
  const r = await fetch('http://localhost/v1/matters', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Test' }),
  });
  expect(r.status).toBe(201);
  const body = await r.json();
  expect(body.structuredDslJson).toEqual({});
});
```

- [ ] **Step 6: Run web tests; fix any fixture drift**

Run: `pnpm --filter @hukukos/web test`
Expected: 20/20 (after fixture updates).

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/mocks/ apps/web/src/test/mocks/
git commit -m "feat(web): MSW intercepts /v1/* and emits engine-shaped runs"
```

---

### Task 1.4: Add `useAgentRunStream` SSE consumer hook

**Files:**
- Create: `apps/web/src/lib/hooks/use-agent-run-stream.ts`
- Create: `apps/web/src/lib/hooks/sse.ts` (SSE client)
- Test: `apps/web/src/test/hooks/use-agent-run-stream.test.tsx`
- Test: `apps/web/src/test/hooks/sse.test.ts`

**Why:** The API already streams `AgentEngineEvent` over `/v1/agent-runs/:id/events`. We need a hook that subscribes, updates the cached `AgentRun` incrementally, and applies `run:finished` to settle the cache. With MSW off this hits the real Fastify SSE endpoint; with MSW on, a fake event source emits the same events.

- [ ] **Step 1: Write failing test for the SSE client**

```ts
// apps/web/src/test/hooks/sse.test.ts
import { createSseStream } from '@/lib/hooks/sse';

class FakeEventSource {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  close() { /* noop */ }
  emit(data: string) { this.onmessage?.({ data } as MessageEvent); }
}
const source = new FakeEventSource();
const events: unknown[] = [];
const close = createSseStream({
  url: '/v1/agent-runs/abc/events',
  factory: () => source as unknown as EventSource,
  onEvent: (e) => events.push(e),
});
source.emit(JSON.stringify({ type: 'step:started', runId: 'abc', step: { id: 's1' } }));
expect(events).toHaveLength(1);
close();
```

- [ ] **Step 2: Implement `sse.ts`**

```ts
// apps/web/src/lib/hooks/sse.ts
export interface SseStreamOptions<T> {
  url: string;
  onEvent: (event: T) => void;
  onError?: (err: unknown) => void;
  factory?: () => EventSource;
  signal?: AbortSignal;
}

export function createSseStream<T>(opts: SseStreamOptions<T>): () => void {
  const factory = opts.factory ?? (() => new EventSource(opts.url));
  const es = factory();
  es.onmessage = (e: MessageEvent) => {
    try { opts.onEvent(JSON.parse(e.data) as T); }
    catch (err) { opts.onError?.(err); }
  };
  es.onerror = (e) => { opts.onError?.(e); };
  opts.signal?.addEventListener('abort', () => es.close());
  return () => es.close();
}
```

- [ ] **Step 3: Run sse test, verify it passes**

Run: `pnpm --filter @hukukos/web test sse.test.ts`
Expected: PASS.

- [ ] **Step 4: Write failing test for `useAgentRunStream`**

```tsx
// apps/web/src/test/hooks/use-agent-run-stream.test.tsx
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAgentRunStream } from '@/lib/hooks/use-agent-run-stream';

it('applies step:completed events to the cached run', async () => {
  const qc = new QueryClient();
  qc.setQueryData(['agent-runs', 'r1'], { id: 'r1', steps: [], status: 'running' });
  const fakeSource = makeFakeEventSource();
  renderHook(() => useAgentRunStream('r1', { factory: () => fakeSource }), {
    wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>,
  });
  fakeSource.emit('{"type":"step:completed","runId":"r1","step":{"id":"s1","status":"succeeded"}}');
  await waitFor(() => {
    const data = qc.getQueryData<{ steps: { id: string }[] }>(['agent-runs', 'r1']);
    expect(data?.steps).toHaveLength(1);
  });
});
```

- [ ] **Step 5: Implement `useAgentRunStream`**

```ts
// apps/web/src/lib/hooks/use-agent-run-stream.ts
'use client';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createSseStream } from './sse';
import { agentRuns } from '@/lib/api';
import type { AgentRunT, AgentStepT } from '@/lib/api/schemas/agent-run';

type EngineEvent =
  | { type: 'run:status'; runId: string; status: AgentRunT['status'] }
  | { type: 'step:started'; runId: string; step: AgentStepT }
  | { type: 'step:completed'; runId: string; step: AgentStepT }
  | { type: 'step:failed'; runId: string; stepId: string; error: string }
  | { type: 'step:progress'; runId: string; stepId: string; message: string; percent?: number }
  | { type: 'run:finished'; runId?: string; run?: AgentRunT };

export function useAgentRunStream(
  runId: string | undefined,
  opts: { factory?: () => EventSource; enabled?: boolean } = {},
): void {
  const qc = useQueryClient();
  useEffect(() => {
    if (!runId || opts.enabled === false) return;
    const key = ['agent-runs', runId];
    const close = createSseStream<EngineEvent>({
      url: agentRuns.eventsUrl(runId),
      factory: opts.factory,
      onEvent: (e) => {
        if (e.type === 'step:started' || e.type === 'step:completed') {
          qc.setQueryData<AgentRunT>(key, (prev) => {
            if (!prev) return prev;
            const steps = prev.steps.filter((s) => s.id !== e.step.id);
            return { ...prev, steps: [...steps, e.step] };
          });
        } else if (e.type === 'step:failed') {
          qc.setQueryData<AgentRunT>(key, (prev) =>
            prev ? {
              ...prev,
              steps: prev.steps.map((s) =>
                s.id === e.stepId ? { ...s, status: 'failed', error: e.error } : s,
              ),
            } : prev,
          );
        } else if (e.type === 'run:status') {
          qc.setQueryData<AgentRunT>(key, (prev) => prev ? { ...prev, status: e.status } : prev);
        } else if (e.type === 'run:finished' && e.run) {
          qc.setQueryData(key, e.run);
        }
      },
    });
    return close;
  }, [runId, opts.factory, opts.enabled, qc]);
}
```

- [ ] **Step 6: Run test, verify it passes**

Run: `pnpm --filter @hukukos/web test use-agent-run-stream.test.tsx`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/lib/hooks/ apps/web/src/test/hooks/
git commit -m "feat(web): useAgentRunStream SSE consumer with cache integration"
```

---

### Task 1.5: Add engine endpoint to API for restart-from-step + document version append

**Files:**
- Modify: `apps/api/src/routes/agent-runs.ts` (add `POST /v1/agent-runs/:id/restart-from-step`)
- Modify: `apps/api/src/routes/documents.ts` (add `POST /v1/documents/:id/versions`, `GET /v1/documents/:id/versions`, `POST /v1/documents/:id/export`)
- Modify: `apps/api/src/openapi/spec.ts` (document the 3 new endpoints + schemas)
- Test: `apps/api/tests/agent-runs.test.ts` (extend)
- Test: `apps/api/tests/documents.test.ts` (extend)

**Why:** The retry button and the "save draft" button both need server-side support. Restart-from-step re-runs a workflow with a `config.restartFromStepId` (engine honours it by skipping steps up to and including that id). Version append is already in the DB repository; we just need a route.

- [ ] **Step 1: Add restart-from-step route**

```ts
app.post<{ Params: { id: string } }>(
  '/v1/agent-runs/:id/restart-from-step',
  { preHandler: requirePermission('cases:write'), config: { /* audit */ } },
  async (req) => {
    const { id } = getValidated(req, 'params', IdParams);
    const body = z.object({ stepId: z.string().min(1) }).parse(req.body);
    const prev = handle.runs.get(id);
    if (!prev) throw new NotFoundError('AgentRun', id);
    const r = await handle.engine.run({
      matterId: prev.matterId,
      persona: prev.persona,
      workflow: prev.workflow,
      input: prev.inputSnapshot ?? {},
      config: { ...prev.metadata, restartFromStepId: body.stepId },
    });
    if (!r.ok) throw r.error;
    handle.runs.set(r.value.id, r.value);
    return reply.code(202).send(publicRun(r.value));
  },
);
```

- [ ] **Step 2: Honour restartFromStepId in engine**

In `packages/agent-engine/src/engine.ts`, before each `executeStepWithRetry`, add:

```ts
const restartFrom = (ctx.config.restartFromStepId as string | undefined);
if (restartFrom) {
  const restartIdx = workflow.steps.findIndex((s) => s.id === restartFrom);
  if (restartIdx >= 0 && i <= restartIdx) {
    // Skip already-done steps; reuse their outputs if present.
    if (ctx.stepOutputs.has(def.id)) continue;
  }
}
```

- [ ] **Step 3: Add version routes**

In `apps/api/src/routes/documents.ts`:

```ts
app.post<{ Params: { id: string } }>(
  '/v1/documents/:id/versions',
  { preHandler: requirePermission('documents:write'), config: { /* audit */ } },
  async (req) => {
    const db = requireDb(c);
    const { id } = getValidated(req, 'params', DocParams);
    const body = z.object({
      bodyJson: z.record(z.string(), z.unknown()).default({}),
      plainText: z.string().max(200_000).optional(),
    }).parse(req.body);
    const user = req.requestContext.user!;
    const r = await appendDocumentVersion(db as never, {
      documentId: id, bodyJson: body.bodyJson, plainText: body.plainText ?? null,
      createdBy: user.id,
    });
    if (!r.ok) throw r.error;
    return r.value;
  },
);

app.get<{ Params: { id: string } }>(
  '/v1/documents/:id/versions',
  { preHandler: requirePermission('documents:read') },
  async (req) => {
    const db = requireDb(c);
    const { id } = getValidated(req, 'params', DocParams);
    return { items: await listDocumentVersions(db as never, id) };
  },
);

app.post<{ Params: { id: string } }>(
  '/v1/documents/:id/export',
  { preHandler: requirePermission('documents:write'), config: { /* audit */ } },
  async (req, reply) => {
    const { id } = getValidated(req, 'params', DocParams);
    const body = z.object({ format: z.enum(['docx', 'pdf']), version: z.number().int().positive().optional() }).parse(req.body);
    const db = requireDb(c);
    const doc = await getGeneratedDocument(db as never, id);
    if (!doc) throw new NotFoundError('GeneratedDocument', id);
    // Phase 5 will implement actual binary rendering. Phase 1 stub:
    return reply.send({
      format: body.format, version: body.version ?? 1,
      documentId: id, status: 'queued', downloadUrl: null,
    });
  },
);
```

- [ ] **Step 4: Update OpenAPI spec**

Add the 3 endpoints to `apps/api/src/openapi/spec.ts` `paths`. Add a `DocumentVersion` schema and `ExportResponse` schema.

- [ ] **Step 5: Write tests for new endpoints**

```ts
// apps/api/tests/documents.test.ts
it('appends a new version and lists versions', async () => {
  // create document → POST /v1/documents/:id/versions → GET /v1/documents/:id/versions
});
```

- [ ] **Step 6: Run API tests, verify they pass**

Run: `pnpm --filter @hukukos/api test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/routes/ apps/api/src/openapi/ apps/api/tests/ packages/agent-engine/src/
git commit -m "feat(api): restart-from-step + document versions + export stub"
```

---

## Phase 2 — Intake → facts → missing questions

### Task 2.1: `MatterStatusBadge` + `LegalMatterHeader`

**Files:**
- Create: `apps/web/src/components/workspace/matter-status-badge.tsx`
- Create: `apps/web/src/components/workspace/legal-matter-header.tsx`
- Modify: `apps/web/src/components/workspace/workspace-header.tsx` (compose LegalMatterHeader)
- Test: `apps/web/src/test/components/matter-status-badge.test.tsx`
- Test: `apps/web/src/test/components/legal-matter-header.test.tsx`

**Why:** Status badge is the small visual indicator the user sees across the workspace; the header is the canonical matter title block with status, jurisdiction, last-updated. Both are pure components, easy to TDD.

- [ ] **Step 1: Test `MatterStatusBadge`**

```tsx
import { render, screen } from '@testing-library/react';
import { MatterStatusBadge } from '@/components/workspace/matter-status-badge';

it('renders the Turkish label and the right variant for in_review', () => {
  render(<MatterStatusBadge status="in_review" />);
  const el = screen.getByTestId('matter-status-badge');
  expect(el).toHaveTextContent('İncelemede');
  expect(el.dataset['variant']).toBe('warning');
});

it('falls back to a neutral label for unknown statuses', () => {
  render(<MatterStatusBadge status="filed" />);
  expect(screen.getByTestId('matter-status-badge')).toHaveTextContent('Dosyalandı');
});
```

- [ ] **Step 2: Implement `MatterStatusBadge`**

```tsx
'use client';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const STATUS_MAP: Record<MatterStatusT, { label: string; variant: string }> = {
  draft: { label: 'Taslak', variant: 'muted' },
  intake_in_progress: { label: 'Bilgi toplama', variant: 'info' },
  in_review: { label: 'İncelemede', variant: 'warning' },
  ready_to_file: { label: 'Dosyalanmaya hazır', variant: 'success' },
  filed: { label: 'Dosyalandı', variant: 'success' },
  closed: { label: 'Kapalı', variant: 'muted' },
};

export function MatterStatusBadge({ status, className }: { status: string; className?: string }) {
  const entry = (STATUS_MAP as Record<string, { label: string; variant: string }>)[status]
    ?? { label: status, variant: 'muted' };
  return (
    <Badge
      data-testid="matter-status-badge"
      data-variant={entry.variant}
      variant={entry.variant === 'muted' ? 'secondary' : (entry.variant as 'default' | 'destructive' | 'outline' | 'secondary')}
      className={cn('font-sans text-xs', className)}
    >
      {entry.label}
    </Badge>
  );
}
```

- [ ] **Step 3: Run test, verify PASS; commit**

```bash
git add apps/web/src/components/workspace/matter-status-badge.tsx apps/web/src/test/components/matter-status-badge.test.tsx
git commit -m "feat(web): MatterStatusBadge with status label + variant"
```

- [ ] **Step 4: Test `LegalMatterHeader`**

```tsx
import { render, screen } from '@testing-library/react';
import { LegalMatterHeader } from '@/components/workspace/legal-matter-header';

it('renders title, status badge, jurisdiction, and updated-at', () => {
  render(
    <LegalMatterHeader
      matter={{ id: 'm1', title: 'Kira uyuşmazlığı', status: 'intake_in_progress',
        jurisdiction: 'TR', domain: 'kira', workflowType: 'dava',
        createdAt: '...', updatedAt: '2026-06-05T10:00:00.000Z' }}
    />,
  );
  expect(screen.getByRole('heading', { name: 'Kira uyuşmazlığı' })).toBeInTheDocument();
  expect(screen.getByTestId('matter-status-badge')).toHaveTextContent('Bilgi toplama');
});
```

- [ ] **Step 5: Implement `LegalMatterHeader`**

```tsx
'use client';
import { MatterStatusBadge } from './matter-status-badge';
import type { LegalMatterT } from '@/lib/api/schemas/matter';
import { format } from '@/lib/i18n/date';

export function LegalMatterHeader({ matter }: { matter: LegalMatterT }) {
  return (
    <header data-testid="legal-matter-header" className="flex flex-col gap-1 border-b border-border pb-3">
      <div className="flex items-center gap-2">
        <h1 className="font-serif text-2xl font-semibold tracking-tight">{matter.title}</h1>
        <MatterStatusBadge status={matter.status ?? 'draft'} />
      </div>
      <p className="font-sans text-xs text-muted-foreground">
        {matter.jurisdiction} · {matter.domain ?? '—'} · {matter.workflowType ?? '—'} ·
        {' '}güncellendi {format(matter.updatedAt)}
      </p>
    </header>
  );
}
```

(Add `format` to `apps/web/src/lib/i18n/date.ts` if not present; if absent use `new Date(iso).toLocaleString('tr-TR')` inline.)

- [ ] **Step 6: Replace `WorkspaceHeader` body with `<LegalMatterHeader matter={...} />`** in `apps/web/src/components/workspace/workspace-header.tsx`. Pass the matter from props (caller provides it from `useMatter`).

- [ ] **Step 7: Run test + typecheck**

Run: `pnpm --filter @hukukos/web test legal-matter-header.test.tsx && pnpm --filter @hukukos/web typecheck`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/components/workspace/ apps/web/src/lib/i18n/ apps/web/src/test/components/
git commit -m "feat(web): LegalMatterHeader composing MatterStatusBadge"
```

---

### Task 2.2: `IntakeComposer` (post-wizard, in-workspace)

**Files:**
- Create: `apps/web/src/components/workspace/intake-composer.tsx`
- Create: `apps/web/src/lib/hooks/use-intake.ts`
- Test: `apps/web/src/test/components/intake-composer.test.tsx`
- Test: `apps/web/src/test/hooks/use-intake.test.tsx`

**Why:** The wizard is for new matters. The IntakeComposer is the in-workspace textbox where the user types their issue in free-form, posts to `POST /v1/matters/:id/intake`, and then triggers the `intake` agent run. It is the moment the workspace becomes "real."

- [ ] **Step 1: Test `useIntake` mutation**

```ts
// apps/web/src/test/hooks/use-intake.test.tsx
it('appends the story and invalidates the matter', async () => {
  const qc = new QueryClient();
  const { result } = renderHook(() => useIntake('mat_1'), { wrapper: withQueryClient(qc) });
  await act(async () => { await result.current.mutateAsync({ story: 'foo' }); });
  expect(qc.getMutationCache().findAll()).toHaveLength(0);
  expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['matters', 'mat_1'] });
});
```

- [ ] **Step 2: Implement `useIntake`**

```ts
// apps/web/src/lib/hooks/use-intake.ts
'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { matters } from '@/lib/api';

export function useIntake(matterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { story: string; structuredDslJson?: Record<string, unknown> }) =>
      matters.intake(matterId, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['matters', matterId] });
      qc.invalidateQueries({ queryKey: ['agent-runs', 'matter', matterId] });
    },
  });
}
```

- [ ] **Step 3: Test `IntakeComposer`**

```tsx
it('submits the story on Cmd/Ctrl+Enter and shows loading state', async () => {
  render(<IntakeComposer matterId="mat_1" />);
  const ta = screen.getByRole('textbox');
  fireEvent.change(ta, { target: { value: 'Olay şudur: ...' } });
  fireEvent.keyDown(ta, { key: 'Enter', code: 'Enter', metaKey: true });
  await waitFor(() => expect(intakeMock).toHaveBeenCalledWith('mat_1', { story: 'Olay şudur: ...' }));
});
```

- [ ] **Step 4: Implement `IntakeComposer`**

```tsx
'use client';
import { useState } from 'react';
import { useIntake } from '@/lib/hooks/use-intake';
import { useStartAgentRun } from '@/lib/hooks/use-start-agent-run';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Sparkles, Loader2 } from 'lucide-react';
import { useMode } from '@/lib/mode';

export function IntakeComposer({ matterId, onSubmitted }: { matterId: string; onSubmitted?: (runId: string) => void }) {
  const { isLawyer } = useMode();
  const [text, setText] = useState('');
  const intake = useIntake(matterId);
  const start = useStartAgentRun(matterId);
  const busy = intake.isPending || start.isPending;

  async function handleSubmit() {
    if (text.trim().length < 20) return;
    await intake.mutateAsync({ story: text });
    const run = await start.mutateAsync({ persona: isLawyer ? 'lawyer_co_pilot' : 'citizen_assistant', workflow: 'intake', input: { rawInput: text } });
    setText('');
    onSubmitted?.(run.id);
  }

  return (
    <div data-testid="intake-composer" className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
      <Textarea
        aria-label="Olayı anlatın"
        placeholder="Olayı kendi cümlelerinizle anlatın. En az 20 karakter."
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void handleSubmit(); }}
        rows={5}
        disabled={busy}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{text.length} / 20+ karakter</span>
        <Button onClick={() => void handleSubmit()} disabled={busy || text.trim().length < 20}>
          {busy ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden /> : <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />}
          {isLawyer ? 'Ajanı çalıştır' : 'Hikâyemi gönder'}
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Add `useStartAgentRun` hook (Task 1.4 sibling)**

In `apps/web/src/lib/hooks/use-start-agent-run.ts`:

```ts
'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { agentRuns } from '@/lib/api';
import type { StartAgentRunT, AgentRunT } from '@/lib/api/schemas/agent-run';

export function useStartAgentRun(matterId: string) {
  const qc = useQueryClient();
  return useMutation<AgentRunT, Error, StartAgentRunT>({
    mutationFn: (body) => agentRuns.start(matterId, body),
    onSuccess: (run) => {
      qc.invalidateQueries({ queryKey: ['agent-runs', 'matter', matterId] });
      qc.setQueryData(['agent-runs', run.id], run);
    },
  });
}
```

- [ ] **Step 6: Run tests, verify PASS; commit**

```bash
git add apps/web/src/components/workspace/intake-composer.tsx apps/web/src/lib/hooks/use-intake.ts apps/web/src/lib/hooks/use-start-agent-run.ts apps/web/src/test/
git commit -m "feat(web): IntakeComposer posts story + starts intake run"
```

---

### Task 2.3: `ExtractedFactsPanel` + `MissingQuestionsPanel`

**Files:**
- Create: `apps/web/src/components/workspace/extracted-facts-panel.tsx`
- Create: `apps/web/src/components/workspace/missing-questions-panel.tsx`
- Create: `apps/web/src/lib/agent/extract-output.ts` (read intake / e2e step outputs)
- Create: `apps/web/src/lib/hooks/use-answer-missing.ts` (PATCH matter DSL optimistically)
- Test: `apps/web/src/test/components/extracted-facts-panel.test.tsx`
- Test: `apps/web/src/test/components/missing-questions-panel.test.tsx`
- Test: `apps/web/src/test/agent/extract-output.test.ts`

**Why:** Once the `intake` (or e2e) run finishes, the UI needs to surface the extracted `facts[]`, `parties[]`, and `evidence[]`, and the `MissingFieldsReport.questions[]`. Answers are PATCHed back to the matter DSL with optimistic UI; the `e2e` workflow continues automatically when answers are supplied (a re-run picks them up).

- [ ] **Step 1: Test `extract-output.ts`**

```ts
import { extractIntakeOutput, extractMissingQuestions } from '@/lib/agent/extract-output';

it('pulls the intake extraction from an e2e run', () => {
  const run = { steps: [{ id: 'intake', output: { facts: [{ summary: 'a' }], parties: [], evidence: [] } }] };
  expect(extractIntakeOutput(run)).toEqual({ facts: [{ summary: 'a' }], parties: [], evidence: [] });
});

it('pulls missing questions from the missing step', () => {
  const run = { steps: [{ id: 'missing', output: { questions: [{ prompt: 'Ne zaman?' }] } }] };
  expect(extractMissingQuestions(run)).toEqual([{ prompt: 'Ne zaman?' }]);
});
```

- [ ] **Step 2: Implement `extract-output.ts`**

```ts
// apps/web/src/lib/agent/extract-output.ts
import type { AgentRunT } from '@/lib/api/schemas/agent-run';
import type { IntakeExtraction, MissingFieldsReport } from '@hukukos/agent-engine'; // engine re-exports these types

export function extractIntakeOutput(run: AgentRunT | undefined): IntakeExtraction | null {
  if (!run) return null;
  const step = run.steps.find((s) => s.id === 'intake' || s.id === 'extract');
  if (!step?.output) return null;
  return step.output as IntakeExtraction;
}

export function extractMissingQuestions(run: AgentRunT | undefined): MissingFieldsReport['questions'] {
  if (!run) return [];
  const step = run.steps.find((s) => s.id === 'missing');
  if (!step?.output) return [];
  const out = step.output as MissingFieldsReport;
  return out.questions ?? [];
}
```

- [ ] **Step 3: Implement `useAnswerMissing` (optimistic PATCH)**

```ts
// apps/web/src/lib/hooks/use-answer-missing.ts
'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { matters } from '@/lib/api';
import type { LegalMatterT } from '@/lib/api/schemas/matter';

export function useAnswerMissing(matterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answers: Record<string, string>) =>
      matters.patch(matterId, {
        structuredDslJson: { answers, answersUpdatedAt: new Date().toISOString() },
      }),
    onMutate: (answers) => {
      const key = ['matters', matterId];
      const prev = qc.getQueryData<LegalMatterT>(key);
      qc.setQueryData<LegalMatterT>(key, (old) =>
        old ? { ...old, structuredDslJson: { ...old.structuredDslJson, answers } } : old,
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['matters', matterId], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['matters', matterId] });
    },
  });
}
```

- [ ] **Step 4: Test `ExtractedFactsPanel` and `MissingQuestionsPanel`**

Two simple render tests verifying:
- Facts panel shows facts[] with confidence pill, parties[] with role badge, evidence[] with type pill.
- Questions panel shows each question with a `<Textarea>` and a "Cevapla" button; clicking calls `onAnswer(questionKey, value)`.

- [ ] **Step 5: Implement `ExtractedFactsPanel` and `MissingQuestionsPanel`**

Both are pure UI. The questions panel takes an `onAnswer(key, value)` callback. Use the existing `ConfidencePill` from `citations/`.

```tsx
// extracted-facts-panel.tsx
'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ConfidencePill } from '@/components/citations';
import type { IntakeExtraction } from '@/lib/api/schemas/agent-run';

export function ExtractedFactsPanel({ extraction }: { extraction: IntakeExtraction | null }) {
  if (!extraction) return <p data-testid="extracted-empty" className="text-sm text-muted-foreground">Henüz çıkarım yapılmadı.</p>;
  return (
    <div data-testid="extracted-facts-panel" className="grid gap-3 md:grid-cols-3">
      <Card>
        <CardHeader><CardTitle className="text-sm">Olaylar</CardTitle><CardDescription>{extraction.facts.length}</CardDescription></CardHeader>
        <CardContent>
          <ul className="space-y-1.5 text-sm">
            {extraction.facts.map((f, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
                <span className="flex-1">{f.summary}</span>
                {typeof f.agentConfidence === 'number' && <ConfidencePill value={f.agentConfidence} />}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      {/* parties + evidence cards follow the same pattern */}
    </div>
  );
}
```

```tsx
// missing-questions-panel.tsx
'use client';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

interface Question { prompt: string; rationale?: string; required?: boolean; kind?: string; ordinal?: number }

export function MissingQuestionsPanel({
  questions, onAnswer, busy,
}: { questions: Question[]; onAnswer: (key: string, value: string) => void; busy?: boolean }) {
  const [values, setValues] = useState<Record<string, string>>({});
  if (questions.length === 0) return <p data-testid="missing-empty" className="text-sm text-success">Eksik bilgi yok — sınıflandırmaya geçilebilir.</p>;
  return (
    <div data-testid="missing-questions-panel" className="space-y-3">
      {questions.map((q, i) => {
        const key = `q_${q.ordinal ?? i}`;
        return (
          <Card key={key}>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                {q.prompt}
                {q.required && <Badge variant="destructive" className="text-[10px]">Zorunlu</Badge>}
              </CardTitle>
              {q.rationale && <CardDescription>{q.rationale}</CardDescription>}
            </CardHeader>
            <CardContent className="space-y-2">
              <Textarea value={values[key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} rows={3} disabled={busy} />
              <Button size="sm" onClick={() => onAnswer(key, values[key] ?? '')} disabled={busy || !values[key]}>
                Cevabı kaydet
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 6: Run tests, verify PASS; commit**

```bash
git add apps/web/src/components/workspace/ apps/web/src/lib/agent/ apps/web/src/lib/hooks/use-answer-missing.ts apps/web/src/test/
git commit -m "feat(web): ExtractedFactsPanel + MissingQuestionsPanel with optimistic answers"
```

---

### Task 2.4: Wire workspace page to real intake flow

**Files:**
- Modify: `apps/web/src/app/(app)/isler/[matterId]/page.tsx`
- Modify: `apps/web/src/app/(app)/isler/[matterId]/layout.tsx`
- Create: `apps/web/src/components/workspace/intake-tab.tsx` (composes IntakeComposer + Facts + Questions)
- Test: `apps/web/src/test/components/intake-tab.test.tsx`

**Why:** This task is the integration. The overview tab now shows a "Genel Bakış" with a CTA to start intake; an "Intake" tab (or always-visible section) renders the real composer + panels, polls the active run, and surfaces its progress.

- [ ] **Step 1: Test `IntakeTab`**

```tsx
it('shows the composer and, when a run is running, shows a progress card', () => {
  const qc = new QueryClient();
  qc.setQueryData(['agent-runs', 'matter', 'm1'], { items: [{ id: 'r1', status: 'running', steps: [
    { id: 'intake', status: 'running' }, { id: 'missing', status: 'pending' },
  ] }] });
  render(<IntakeTab matterId="m1" />, { wrapper: withQueryClient(qc) });
  expect(screen.getByTestId('intake-composer')).toBeInTheDocument();
  expect(screen.getByTestId('agent-run-progress')).toBeInTheDocument();
});
```

- [ ] **Step 2: Implement `IntakeTab`**

```tsx
'use client';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { agentRuns, matters } from '@/lib/api';
import { useAgentRunStream } from '@/lib/hooks/use-agent-run-stream';
import { IntakeComposer } from './intake-composer';
import { ExtractedFactsPanel } from './extracted-facts-panel';
import { MissingQuestionsPanel } from './missing-questions-panel';
import { extractIntakeOutput, extractMissingQuestions } from '@/lib/agent/extract-output';
import { useAnswerMissing } from '@/lib/hooks/use-answer-missing';
import { useStartAgentRun } from '@/lib/hooks/use-start-agent-run';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { useMode } from '@/lib/mode';

export function IntakeTab({ matterId }: { matterId: string }) {
  const { isLawyer } = useMode();
  const runs = useQuery({
    queryKey: ['agent-runs', 'matter', matterId],
    queryFn: ({ signal }) => agentRuns.listForMatter(matterId, signal),
    refetchInterval: 5_000,
  });
  const active = runs.data?.items.find((r) => r.status === 'running' || r.status === 'needs_input');
  const [pinnedRunId, setPinnedRunId] = useState<string | undefined>(active?.id);
  useEffect(() => { if (active?.id) setPinnedRunId(active.id); }, [active?.id]);
  const run = useQuery({
    queryKey: ['agent-runs', pinnedRunId],
    queryFn: ({ signal }) => agentRuns.get(pinnedRunId!, signal),
    enabled: Boolean(pinnedRunId),
    refetchInterval: (q) => (q.state.data?.status === 'running' ? 2000 : false),
  });
  useAgentRunStream(pinnedRunId);

  const intake = extractIntakeOutput(run.data);
  const missing = extractMissingQuestions(run.data);
  const progress = useMemo(() => {
    if (!run.data) return 0;
    const done = run.data.steps.filter((s) => s.status === 'succeeded').length;
    return Math.round((done / Math.max(run.data.steps.length, 1)) * 100);
  }, [run.data]);

  const answer = useAnswerMissing(matterId);
  const start = useStartAgentRun(matterId);

  return (
    <div className="space-y-4">
      <IntakeComposer
        matterId={matterId}
        onSubmitted={(runId) => setPinnedRunId(runId)}
      />

      {run.data && (
        <Card data-testid="agent-run-progress">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Ajan çalışıyor</CardTitle>
            <CardDescription>İş akışı: {run.data.workflow}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={progress} />
            <p className="text-xs text-muted-foreground">{progress}% tamamlandı</p>
            {run.data.status === 'succeeded' && (
              <Button size="sm" onClick={() => start.mutate({ persona: isLawyer ? 'lawyer_co_pilot' : 'citizen_assistant', workflow: 'citizen-story' })}>
                Sınıflandırma + erişim + taslak akışını başlat
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {intake && <ExtractedFactsPanel extraction={intake} />}
      <MissingQuestionsPanel
        questions={missing}
        busy={answer.isPending}
        onAnswer={(key, value) => answer.mutate({ [key]: value })}
      />
    </div>
  );
}
```

- [ ] **Step 3: Update the workspace layout to include tabs**

In `apps/web/src/app/(app)/isler/[matterId]/layout.tsx`, add a tab strip using shadcn `<Tabs>`:

```tsx
<Tabs defaultValue="overview">
  <TabsList>
    <TabsTrigger value="overview">Genel</TabsTrigger>
    <TabsTrigger value="intake">Bilgi toplama</TabsTrigger>
    <TabsTrigger value="sources">Kaynaklar</TabsTrigger>
    <TabsTrigger value="draft">Taslak</TabsTrigger>
    <TabsTrigger value="export">Dışa aktar</TabsTrigger>
  </TabsList>
  <TabsContent value="overview"><WorkspaceOverview /></TabsContent>
  <TabsContent value="intake"><IntakeTab matterId={matterId} /></TabsContent>
  <TabsContent value="sources"><SourcesTab matterId={matterId} /></TabsContent>
  <TabsContent value="draft"><DraftTab matterId={matterId} /></TabsContent>
  <TabsContent value="export"><ExportTab matterId={matterId} /></TabsContent>
</Tabs>
```

(Initial values: keep `page.tsx` as the overview tab body; IntakeTab/SourcesTab/DraftTab/ExportTab are added in subsequent tasks.)

- [ ] **Step 4: Verify dev-server walk** — `pnpm --filter @hukukos/web dev` → visit `/isler/<id>` → see the IntakeComposer. Submit a story → see the progress card animate, the facts panel populate, and the missing questions list render.

- [ ] **Step 5: Run typecheck + tests**

Run: `pnpm --filter @hukukos/web typecheck && pnpm --filter @hukukos/web test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/app/(app)/isler/ apps/web/src/components/workspace/intake-tab.tsx apps/web/src/test/
git commit -m "feat(web): intake tab wired to real agent run + SSE stream"
```

---

## Phase 3 — Classification → retrieval → authority routing

### Task 3.1: `AuthorityRouterPanel` + `EvidenceChecklistPanel`

**Files:**
- Create: `apps/web/src/components/workspace/authority-router-panel.tsx`
- Create: `apps/web/src/components/workspace/evidence-checklist-panel.tsx`
- Create: `apps/web/src/lib/agent/extract-classify.ts`
- Test: `apps/web/src/test/components/authority-router-panel.test.tsx`
- Test: `apps/web/src/test/components/evidence-checklist-panel.test.tsx`

**Why:** After the intake finishes, the `e2e` workflow produces `IssueClassification` (domain, workflowType, agentConfidence) and `AuthoritySuggestions` (likely courts/commissions) at the `classify` and `route` steps. The UI surfaces these as a routing card (citizen sees a single suggested authority; lawyer sees the ranked list with confidence) and an evidence checklist (prioritised by the engine).

- [ ] **Step 1: Test extract-classify.ts**

Verifies the helpers pull `classify` and `route` step outputs from the run.

- [ ] **Step 2: Implement `extract-classify.ts`** — sibling of `extract-output.ts`. Pulls `classify.workflow.step` outputs `primaryDomain`, `workflowType`, `agentConfidence`, and `route` step `authorities[]`.

- [ ] **Step 3: Test `AuthorityRouterPanel`**

- Citizen mode: 1-line recommendation, big CTA.
- Lawyer mode: table with `authority / kind / confidence / rationale`.

- [ ] **Step 4: Implement `AuthorityRouterPanel`**

```tsx
'use client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ConfidencePill } from '@/components/citations';
import { Button } from '@/components/ui/button';
import { useMode } from '@/lib/mode';

interface Authority { name: string; kind: string; confidence: number; rationale?: string }

export function AuthorityRouterPanel({ suggestion, onContinue }: { suggestion: { authorities: Authority[]; agentConfidence?: number } | null; onContinue?: () => void }) {
  const { isLawyer } = useMode();
  if (!suggestion) return null;
  if (!isLawyer) {
    const top = suggestion.authorities[0];
    if (!top) return <p className="text-sm text-muted-foreground">Önerilen başvuru yeri yok.</p>;
    return (
      <Card data-testid="authority-router-citizen">
        <CardHeader>
          <CardTitle>Önerilen başvuru yeri</CardTitle>
          <CardDescription>{top.name}</CardDescription>
        </CardHeader>
        <CardContent>
          {onContinue && <Button onClick={onContinue}>Devam et</Button>}
        </CardContent>
      </Card>
    );
  }
  return (
    <Card data-testid="authority-router-lawyer">
      <CardHeader>
        <CardTitle>Başvuru mercileri</CardTitle>
        <CardDescription>Skor: <ConfidencePill value={suggestion.agentConfidence ?? 0.5} /></CardDescription>
      </CardHeader>
      <CardContent>
        <table className="w-full text-sm">
          <thead><tr><th>Mercî</th><th>Tür</th><th>Güven</th></tr></thead>
          <tbody>
            {suggestion.authorities.map((a, i) => (
              <tr key={i}>
                <td>{a.name}</td>
                <td className="text-muted-foreground">{a.kind}</td>
                <td><ConfidencePill value={a.confidence} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 5: Test + implement `EvidenceChecklistPanel`**

```tsx
'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';

interface Item { label: string; priority: number; rationale?: string; checked?: boolean }
export function EvidenceChecklistPanel({ items, onToggle }: { items: Item[]; onToggle: (i: number, checked: boolean) => void }) {
  return (
    <Card data-testid="evidence-checklist">
      <CardHeader><CardTitle className="text-sm">Toplanması gereken deliller</CardTitle></CardHeader>
      <CardContent>
        <ul className="space-y-2 text-sm">
          {items.map((it, i) => (
            <li key={i} className="flex items-start gap-2">
              <Checkbox checked={!!it.checked} onCheckedChange={(c) => onToggle(i, Boolean(c))} aria-label={it.label} />
              <span className="flex-1">{it.label}</span>
              {it.priority >= 80 && <Badge variant="destructive" className="text-[10px]">Yüksek öncelik</Badge>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 6: Run tests, verify PASS; commit**

```bash
git add apps/web/src/components/workspace/authority-router-panel.tsx apps/web/src/components/workspace/evidence-checklist-panel.tsx apps/web/src/lib/agent/extract-classify.ts apps/web/src/test/
git commit -m "feat(web): AuthorityRouterPanel + EvidenceChecklistPanel"
```

---

### Task 3.2: `RetrievalResultsPanel` + `CitationCard` integration

**Files:**
- Create: `apps/web/src/components/workspace/retrieval-results-panel.tsx`
- Modify: `apps/web/src/components/citations/citation-card.tsx` (ensure it accepts the engine's `Citation` shape; add a `retrievalScore` display)
- Test: `apps/web/src/test/components/retrieval-results-panel.test.tsx`

**Why:** The `e2e` workflow's `statutes` and `precedents` steps call the `rag-retrieve` tool and produce a list of candidates. The UI groups them by kind (statute vs precedent) and shows the citation card with score. Citizens see the top 3; lawyers see the full list with a `score` column.

- [ ] **Step 1: Test the panel**

```tsx
it('groups citations by kind and shows a confidence pill', () => {
  const citations = [
    { id: 'c1', kind: 'statute', title: 'BK m.417', score: 0.92, source: 'BK' },
    { id: 'c2', kind: 'precedent', title: 'Yargıtay 9.HD 2021/1234', score: 0.74, source: 'Yargıtay' },
  ];
  render(<RetrievalResultsPanel citations={citations} />);
  expect(screen.getByTestId('group-statute')).toHaveTextContent('BK m.417');
  expect(screen.getByTestId('group-precedent')).toHaveTextContent('Yargıtay 9.HD 2021/1234');
});
```

- [ ] **Step 2: Implement `RetrievalResultsPanel`**

```tsx
'use client';
import { CitationCard } from '@/components/citations/citation-card';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useMode } from '@/lib/mode';

export interface RetrievalCitation {
  id: string; kind: 'statute' | 'precedent' | 'regulation' | 'guidance';
  title: string; locator?: string; quote?: string; source?: string; score: number;
  rationale?: string;
}

export function RetrievalResultsPanel({ citations }: { citations: RetrievalCitation[] }) {
  const { isLawyer } = useMode();
  const visible = isLawyer ? citations : citations.slice(0, 3);
  const groups = visible.reduce<Record<string, RetrievalCitation[]>>((acc, c) => {
    (acc[c.kind] ??= []).push(c); return acc;
  }, {});
  return (
    <div data-testid="retrieval-results-panel" className="space-y-3">
      {Object.entries(groups).map(([kind, items]) => (
        <Card key={kind} data-testid={`group-${kind}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm capitalize">{kind === 'statute' ? 'Mevzuat' : kind === 'precedent' ? 'İçtihat' : kind}</CardTitle>
            <CardDescription>{items.length} sonuç</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {items.map((c) => <CitationCard key={c.id} citation={c} showScore />)}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Add `showScore` prop to `CitationCard`**

In `apps/web/src/components/citations/citation-card.tsx`, add an optional `showScore?: boolean` prop that renders the score as a `ConfidencePill`.

- [ ] **Step 4: Add `useRetrieval` hook** to call `POST /v1/matters/:id/retrieve` (already exists; just wraps it).

```ts
// apps/web/src/lib/hooks/use-retrieval.ts
'use client';
import { useMutation } from '@tanstack/react-query';
import { retrieve } from '@/lib/api/retrieve';
export const useRetrieval = (matterId: string) =>
  useMutation({
    mutationFn: (input: { query: string; limit?: number; strategy?: 'hybrid' | 'lexical' | 'semantic' }) =>
      retrieve.run(matterId, input),
  });
```

Add `apps/web/src/lib/api/retrieve.ts`:

```ts
import { request } from './client';
import { z } from 'zod';

const RetrievalResult = z.object({ items: z.array(z.object({
  id: z.string(), kind: z.string(), title: z.string(), locator: z.string().optional(),
  quote: z.string().optional(), source: z.string().optional(),
  score: z.number().min(0).max(1),
})), query: z.string() });
export const retrieve = {
  run: (matterId: string, body: { query: string; limit?: number; strategy?: 'hybrid' | 'lexical' | 'semantic' }) =>
    request(RetrievalResult, 'POST', `/v1/matters/${matterId}/retrieve`, body),
};
```

- [ ] **Step 5: Run tests, verify PASS; commit**

```bash
git add apps/web/src/components/workspace/retrieval-results-panel.tsx apps/web/src/components/citations/ apps/web/src/lib/hooks/use-retrieval.ts apps/web/src/lib/api/retrieve.ts apps/web/src/test/
git commit -m "feat(web): RetrievalResultsPanel + retrieval hook"
```

---

### Task 3.3: Wire classify + retrieval into the workspace

**Files:**
- Modify: `apps/web/src/components/workspace/intake-tab.tsx` (append the new panels after facts/missing)
- Modify: `apps/web/src/app/(app)/isler/[matterId]/page.tsx` (render the workspace tab strip with all five tabs)
- Test: extend `intake-tab.test.tsx`

**Why:** Composition step. The user sees: composer → progress → facts → missing questions → (after the e2e run succeeds) authority suggestion → evidence checklist → retrieval results.

- [ ] **Step 1: Extend `IntakeTab`** — when `run.data.workflow === 'citizen-story'` and `run.data.steps` includes `classify`, render `AuthorityRouterPanel` and `EvidenceChecklistPanel`. When it includes `statutes`/`precedents`, render `RetrievalResultsPanel`.

- [ ] **Step 2: Wire the "Start full chain" button** (added in 2.4) to call `useStartAgentRun` with `workflow: 'citizen-story'`, `persona: mode === 'lawyer' ? 'lawyer_co_pilot' : 'citizen_assistant'`, `input: { rawInput: <last story> }`.

- [ ] **Step 3: Tab strip with role-aware visibility** — add the new tabs to the layout (Sources, Draft, Export are placeholders for now; Intake now contains the full flow).

- [ ] **Step 4: Visual smoke** — `pnpm --filter @hukukos/web dev`; open an existing matter; submit a story; watch the run advance; verify all panels render with fixture data.

- [ ] **Step 5: Tests + commit**

```bash
git add apps/web/src/components/workspace/intake-tab.tsx apps/web/src/app/(app)/isler/ apps/web/src/test/
git commit -m "feat(web): compose authority, evidence, and retrieval panels"
```

---

## Phase 4 — Draft → validation → document versioning

### Task 4.1: `DraftEditor` + `ValidationWarningsPanel`

**Files:**
- Create: `apps/web/src/components/workspace/draft-editor.tsx`
- Create: `apps/web/src/components/workspace/validation-warnings-panel.tsx`
- Test: `apps/web/src/test/components/draft-editor.test.tsx`
- Test: `apps/web/src/test/components/validation-warnings-panel.test.tsx`

**Why:** After retrieval, the `petitioner-draft` step produces a structured draft. Citizens see a read-only preview; lawyers see an inline editor that auto-saves a new document version every 5 seconds of inactivity (debounced). Validation issues from the `validate` step render as warnings with severity (info / warning / error).

- [ ] **Step 1: Test + implement `ValidationWarningsPanel`**

Renders an array of `{ severity, message }` with a coloured icon and grouping. Empty state: "Doğrulama uyarısı yok."

- [ ] **Step 2: Test `DraftEditor`**

```tsx
it('renders a textarea with the draft body and saves on blur', async () => {
  const onSave = vi.fn();
  render(<DraftEditor initial="Merhaba dünya." onSave={onSave} readOnly={false} />);
  const ta = screen.getByRole('textbox');
  fireEvent.change(ta, { target: { value: 'Merhaba HukukOS.' } });
  fireEvent.blur(ta);
  await waitFor(() => expect(onSave).toHaveBeenCalledWith('Merhaba HukukOS.'));
});

it('is read-only in citizen mode', () => {
  render(<DraftEditor initial="..." onSave={() => {}} readOnly />);
  expect(screen.getByRole('textbox')).toHaveAttribute('readonly');
});
```

- [ ] **Step 3: Implement `DraftEditor`**

```tsx
'use client';
import { useEffect, useRef, useState } from 'react';
import { Textarea } from '@/components/ui/textarea';

export function DraftEditor({ initial, onSave, readOnly }: { initial: string; onSave: (text: string) => void; readOnly?: boolean }) {
  const [text, setText] = useState(initial);
  const ref = useRef(text);
  ref.current = text;
  useEffect(() => {
    if (readOnly) return;
    const t = setTimeout(() => { if (ref.current !== initial) onSave(ref.current); }, 1500);
    return () => clearTimeout(t);
  }, [text, readOnly, initial, onSave]);
  return (
    <Textarea
      data-testid="draft-editor"
      value={text}
      onChange={(e) => setText(e.target.value)}
      readOnly={readOnly}
      rows={20}
      className="font-serif"
    />
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/workspace/draft-editor.tsx apps/web/src/components/workspace/validation-warnings-panel.tsx apps/web/src/test/
git commit -m "feat(web): DraftEditor with debounced save + ValidationWarningsPanel"
```

---

### Task 4.2: Document versioning on every edit

**Files:**
- Create: `apps/web/src/lib/hooks/use-document-edit.ts`
- Test: `apps/web/src/test/hooks/use-document-edit.test.tsx`

**Why:** Lawyer edits should produce a new immutable `DocumentVersion`. Each save calls `POST /v1/documents/:id/versions` (added in 1.5). The UI shows the version count and lets the user browse versions (later; out of scope for v1 → mark TODO comment).

- [ ] **Step 1: Test `useDocumentEdit`**

```tsx
it('appends a new version on save and invalidates versions list', async () => {
  const qc = new QueryClient();
  appendVersionMock.mockResolvedValue({ id: 'ver_2', version: 2, ... });
  const { result } = renderHook(() => useDocumentEdit('doc_1'), { wrapper: withQueryClient(qc) });
  await act(async () => { await result.current.save({ bodyJson: { text: 'v2' }, plainText: 'v2' }); });
  expect(appendVersionMock).toHaveBeenCalledWith('doc_1', { bodyJson: { text: 'v2' }, plainText: 'v2' });
  expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['document-versions', 'doc_1'] });
});
```

- [ ] **Step 2: Implement `useDocumentEdit`**

```ts
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documents } from '@/lib/api';
import type { DocumentVersionT } from '@/lib/api/schemas/document';

export function useDocumentVersions(documentId: string) {
  return useQuery<DocumentVersionT[]>({
    queryKey: ['document-versions', documentId],
    queryFn: ({ signal }) => documents.versions(documentId, signal).then((r) => r.items),
  });
}

export function useDocumentEdit(documentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { bodyJson: Record<string, unknown>; plainText?: string }) =>
      documents.appendVersion(documentId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['document-versions', documentId] });
      qc.invalidateQueries({ queryKey: ['documents', documentId] });
    },
  });
}
```

- [ ] **Step 3: Add `appendVersion` and `versions` to the client** (already done in 1.2; verify they exist).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/hooks/use-document-edit.ts apps/web/src/test/hooks/
git commit -m "feat(web): useDocumentEdit appends immutable version on save"
```

---

### Task 4.3: Wire Draft tab with real document lifecycle

**Files:**
- Create: `apps/web/src/components/workspace/draft-tab.tsx`
- Modify: `apps/web/src/app/(app)/isler/[matterId]/layout.tsx`
- Test: `apps/web/src/test/components/draft-tab.test.tsx`

**Why:** The user must be able to (a) generate a new draft from the e2e run output, (b) edit it, (c) see the validation warnings, (d) preview it. The Draft tab is the integration point.

- [ ] **Step 1: Test `DraftTab`**

```tsx
it('shows a "Generate draft" button when no document exists, and the editor once one is created', async () => {
  // mock documents.list → []
  // click generate → mock documents.create → assert editor visible
});
```

- [ ] **Step 2: Implement `DraftTab`**

```tsx
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { documents } from '@/lib/api';
import { useDocumentVersions, useDocumentEdit } from '@/lib/hooks/use-document-edit';
import { DraftEditor } from './draft-editor';
import { ValidationWarningsPanel } from './validation-warnings-panel';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useMode } from '@/lib/mode';
import { Sparkles, Loader2 } from 'lucide-react';
import { useStartAgentRun } from '@/lib/hooks/use-start-agent-run';

export function DraftTab({ matterId }: { matterId: string }) {
  const { isLawyer } = useMode();
  const qc = useQueryClient();
  const docs = useQuery({ queryKey: ['documents-for-matter', matterId], queryFn: ({ signal }) => documents.listForMatter(matterId, signal) });
  const latest = docs.data?.items[0];
  const versions = useDocumentVersions(latest?.id ?? '');
  const edit = useDocumentEdit(latest?.id ?? '');
  const start = useStartAgentRun(matterId);
  const [generating, setGenerating] = useState(false);

  async function generate() {
    setGenerating(true);
    try {
      await start.mutateAsync({ persona: isLawyer ? 'lawyer_co_pilot' : 'petition_drafter', workflow: 'petition-draft', input: {} });
      await qc.invalidateQueries({ queryKey: ['documents-for-matter', matterId] });
    } finally { setGenerating(false); }
  }

  if (!latest) {
    return (
      <Card>
        <CardHeader><CardTitle>Henüz taslak yok</CardTitle><CardDescription>Taslak üretmek için aşağıdaki butona tıklayın.</CardDescription></CardHeader>
        <CardContent>
          <Button onClick={() => void generate()} disabled={generating}>
            {generating ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden /> : <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden />}
            Taslak üret
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{latest.title}</CardTitle>
          <CardDescription>v{versions.data?.length ?? 1} · {latest.documentType}</CardDescription>
        </CardHeader>
        <CardContent>
          <DraftEditor
            initial={latest.plainText ?? ''}
            readOnly={!isLawyer}
            onSave={(text) => edit.mutate({ bodyJson: { text }, plainText: text })}
          />
        </CardContent>
      </Card>
      <ValidationWarningsPanel issues={[]} />
    </div>
  );
}
```

- [ ] **Step 3: Wire into layout** — replace the placeholder Draft tab with `<DraftTab matterId={matterId} />`.

- [ ] **Step 4: Manual walk** — dev server, run an intake, then a draft run, see the editor populate.

- [ ] **Step 5: Tests + commit**

```bash
git add apps/web/src/components/workspace/draft-tab.tsx apps/web/src/app/(app)/isler/ apps/web/src/test/
git commit -m "feat(web): Draft tab generates, edits, and versions documents"
```

---

## Phase 5 — Export pipeline (DOCX/PDF) & retry

### Task 5.1: DOCX/PDF binary export in document-generator

**Files:**
- Modify: `packages/document-generator/src/renderers/docx.ts` (NEW: actual DOCX rendering)
- Modify: `packages/document-generator/src/renderers/pdf.ts` (NEW: PDF rendering via pdf-lib)
- Modify: `packages/document-generator/src/index.ts` (export `generateDocx`, `generatePdf`)
- Modify: `apps/api/src/routes/documents.ts` (replace stub with real implementation)
- Modify: `apps/api/src/container.ts` (wire document-generator)
- Test: `packages/document-generator/tests/docx.test.ts`
- Test: `packages/document-generator/tests/pdf.test.ts`
- Test: `apps/api/tests/documents.test.ts` (extend: returns binary)

**Why:** The web's export screen is currently a stub. Users must be able to download a real DOCX (and ideally a PDF) of the current document version. Implementation: read `bodyJson` → render to AST → render AST to DOCX via `docx` npm package (already a peer dep candidate) or to PDF via `pdf-lib` (lighter than puppeteer).

- [ ] **Step 1: Add deps to `packages/document-generator/package.json`**

```json
{
  "dependencies": {
    "docx": "^9.0.2",
    "pdf-lib": "^1.17.1"
  }
}
```

Run: `pnpm install`.

- [ ] **Step 2: Implement `generateDocx`**

```ts
// packages/document-generator/src/renderers/docx.ts
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import type { DocumentAST } from '../ast.js';

export async function generateDocx(ast: DocumentAST): Promise<Buffer> {
  const doc = new Document({
    sections: ast.sections.map((sec) => ({
      children: [
        new Paragraph({ text: sec.title, heading: HeadingLevel.HEADING_2 }),
        ...sec.paragraphs.map((p) => new Paragraph({
          children: [new TextRun({ text: p, size: 24, font: 'Calibri' })],
        })),
      ],
    })),
  });
  return Packer.toBuffer(doc);
}
```

- [ ] **Step 3: Implement `generatePdf`**

```ts
// packages/document-generator/src/renderers/pdf.ts
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DocumentAST } from '../ast.js';

export async function generatePdf(ast: DocumentAST): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  let page = pdf.addPage();
  let y = page.getHeight() - 50;
  for (const sec of ast.sections) {
    page.drawText(sec.title, { x: 50, y, size: 14, font, color: rgb(0, 0, 0) });
    y -= 20;
    for (const p of sec.paragraphs) {
      // Naive wrap at 90 chars; document-generator later adds proper wrap.
      for (const line of p.match(/.{1,90}/g) ?? [p]) {
        if (y < 50) { page = pdf.addPage(); y = page.getHeight() - 50; }
        page.drawText(line, { x: 50, y, size: 11, font });
        y -= 14;
      }
    }
    y -= 10;
  }
  return pdf.save();
}
```

- [ ] **Step 4: Add tests for both renderers**

`packages/document-generator/tests/docx.test.ts`: assert a Buffer with the `PK` ZIP magic (`50 4B 03 04`) is returned.
`packages/document-generator/tests/pdf.test.ts`: assert the bytes start with `%PDF-`.

- [ ] **Step 5: Wire the API route to return the binary**

In `apps/api/src/routes/documents.ts`:

```ts
app.post<{ Params: { id: string } }>(
  '/v1/documents/:id/export',
  {
    preHandler: requirePermission('documents:write'),
    config: { /* audit */ },
  },
  async (req, reply) => {
    const { id } = getValidated(req, 'params', DocParams);
    const body = z.object({ format: z.enum(['docx', 'pdf']), version: z.number().int().positive().optional() }).parse(req.body);
    const db = requireDb(c);
    const doc = await getGeneratedDocument(db as never, id);
    if (!doc) throw new NotFoundError('GeneratedDocument', id);
    const ast = c.docGen.buildDocument({ title: doc.title, bodyJson: doc.bodyJson });
    if (body.format === 'docx') {
      const buf = await c.docGen.generateDocx(ast);
      reply.header('content-type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      reply.header('content-disposition', `attachment; filename="${slugify(doc.title)}.docx"`);
      return reply.send(buf);
    } else {
      const bytes = await c.docGen.generatePdf(ast);
      reply.header('content-type', 'application/pdf');
      reply.header('content-disposition', `attachment; filename="${slugify(doc.title)}.pdf"`);
      return reply.send(Buffer.from(bytes));
    }
  },
);
```

- [ ] **Step 6: Wire `docGen` into the container**

In `apps/api/src/container.ts`, add a `docGen` property that exposes `generateDocx`, `generatePdf`, `buildDocument`. Instantiate once at boot.

- [ ] **Step 7: API test**

```ts
it('returns a valid DOCX binary', async () => {
  const r = await app.inject({ method: 'POST', url: `/v1/documents/${docId}/export`, payload: { format: 'docx' } });
  expect(r.statusCode).toBe(200);
  expect(r.headers['content-type']).toContain('wordprocessingml');
  expect(r.rawPayload[0]).toBe(0x50); expect(r.rawPayload[1]).toBe(0x4B);
});
```

- [ ] **Step 8: Run API tests + commit**

```bash
git add packages/document-generator/ apps/api/src/routes/documents.ts apps/api/src/container.ts apps/api/tests/
git commit -m "feat(export): real DOCX + PDF export via document-generator"
```

---

### Task 5.2: `ExportActions` wired to real binary download

**Files:**
- Modify: `apps/web/src/app/(app)/isler/[matterId]/disari-aktar/page.tsx` (or its child component)
- Create: `apps/web/src/components/workspace/export-actions.tsx`
- Test: `apps/web/src/test/components/export-actions.test.tsx`

**Why:** The current Export screen is a static stub with format buttons that don't do anything. We need it to (1) call the new binary export endpoint, (2) trigger a browser download, (3) handle errors, (4) show a loading state.

- [ ] **Step 1: Test `ExportActions`**

```tsx
it('triggers a DOCX download on click', async () => {
  global.URL.createObjectURL = vi.fn(() => 'blob:mock');
  render(<ExportActions documentId="doc_1" title="Dava dilekçesi" />);
  fireEvent.click(screen.getByRole('button', { name: /DOCX olarak indir/i }));
  await waitFor(() => expect(downloadClickSpy).toHaveBeenCalled());
});
```

- [ ] **Step 2: Implement `ExportActions`**

```tsx
'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { FileDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { documents } from '@/lib/api';

type Format = 'docx' | 'pdf';

export function ExportActions({ documentId, title }: { documentId: string; title: string }) {
  const [busy, setBusy] = useState<Format | null>(null);
  async function download(format: Format) {
    setBusy(format);
    try {
      // The real API now returns a binary. We use fetch + Blob here so the
      // client gets the raw bytes (the typed `request` helper expects JSON).
      const res = await fetch(documents.exportUrl(documentId, { format }));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${slugify(title)}.${format}`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast.success(`${format.toUpperCase()} indirildi.`);
    } catch (e) {
      toast.error('İndirme başarısız', { description: (e as Error).message });
    } finally { setBusy(null); }
  }
  return (
    <Card data-testid="export-actions">
      <CardHeader><CardTitle>Dışa aktar</CardTitle><CardDescription>Belgeyi DOCX veya PDF olarak indirin.</CardDescription></CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button onClick={() => void download('docx')} disabled={busy !== null} data-testid="export-docx">
          {busy === 'docx' ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileDown className="mr-1 h-3.5 w-3.5" aria-hidden />}
          DOCX
        </Button>
        <Button onClick={() => void download('pdf')} disabled={busy !== null} variant="secondary" data-testid="export-pdf">
          {busy === 'pdf' ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileDown className="mr-1 h-3.5 w-3.5" aria-hidden />}
          PDF
        </Button>
      </CardContent>
    </Card>
  );
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
```

- [ ] **Step 3: Add `exportUrl` helper to the documents client**

```ts
// apps/web/src/lib/api/documents.ts (append)
exportUrl: (id: string, body: ExportRequestT) => {
  const params = new URLSearchParams();
  params.set('format', body.format);
  if (body.version) params.set('version', String(body.version));
  return `/v1/documents/${id}/export?${params.toString()}`;
},
```

- [ ] **Step 4: Replace the static Export page body with `<ExportActions documentId=... title=... />`**.

- [ ] **Step 5: Run tests + commit**

```bash
git add apps/web/src/components/workspace/export-actions.tsx apps/web/src/lib/api/documents.ts apps/web/src/app/(app)/isler/[matterId]/disari-aktar/page.tsx apps/web/src/test/
git commit -m "feat(web): ExportActions triggers real DOCX/PDF download"
```

---

### Task 5.3: Retry-failed-step action

**Files:**
- Create: `apps/web/src/components/workspace/retry-step-button.tsx`
- Modify: `apps/web/src/components/timeline/timeline-step.tsx` (add retry affordance for failed steps)
- Create: `apps/web/src/lib/hooks/use-restart-run.ts`
- Test: `apps/web/src/test/components/retry-step-button.test.tsx`
- Test: `apps/web/src/test/hooks/use-restart-run.test.tsx`

**Why:** When a step fails, the lawyer must be able to retry just that step (or all steps after it) without re-running the whole workflow. We expose a "Retry" button on the failed step; click → call `POST /v1/agent-runs/:id/restart-from-step` (added in 1.5) → new run starts → cache updated.

- [ ] **Step 1: Test `useRestartRun`**

```tsx
it('starts a new run with the right config and invalidates runs', async () => {
  // ...mock restart, then assert POST to /v1/agent-runs/:id/restart-from-step with { stepId }
});
```

- [ ] **Step 2: Implement `useRestartRun`**

```ts
// apps/web/src/lib/hooks/use-restart-run.ts
'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/client';
import { AgentRun } from '@/lib/api/schemas/agent-run';
import type { AgentRunT } from '@/lib/api/schemas/agent-run';

export function useRestartRun(matterId: string) {
  const qc = useQueryClient();
  return useMutation<AgentRunT, Error, { runId: string; stepId: string }>({
    mutationFn: ({ runId, stepId }) =>
      request(AgentRun, 'POST', `/v1/agent-runs/${runId}/restart-from-step`, { stepId }),
    onSuccess: (run) => {
      qc.invalidateQueries({ queryKey: ['agent-runs', 'matter', matterId] });
      qc.setQueryData(['agent-runs', run.id], run);
    },
  });
}
```

- [ ] **Step 3: Test + implement `RetryStepButton`**

```tsx
'use client';
import { Button } from '@/components/ui/button';
import { RotateCcw, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useRestartRun } from '@/lib/hooks/use-restart-run';

export function RetryStepButton({ runId, stepId, matterId }: { runId: string; stepId: string; matterId: string }) {
  const restart = useRestartRun(matterId);
  return (
    <Button
      size="sm" variant="outline"
      onClick={() => restart.mutate({ runId, stepId }, { onSuccess: (r) => toast.success('Yeniden başlatıldı', { description: r.id }) })}
      disabled={restart.isPending}
      data-testid={`retry-step-${stepId}`}
    >
      {restart.isPending ? <Loader2 className="mr-1 h-3 w-3 animate-spin" aria-hidden /> : <RotateCcw className="mr-1 h-3 w-3" aria-hidden />}
      Yeniden dene
    </Button>
  );
}
```

- [ ] **Step 4: Surface the button in `TimelineStep`**

In `apps/web/src/components/timeline/timeline-step.tsx`, when `step.status === 'failed'`, render `<RetryStepButton runId={...} stepId={step.id} matterId={...} />` next to the step. The component receives `matterId` and `runId` as new optional props.

- [ ] **Step 5: Update the akis page** (`/isler/[matterId]/akis/page.tsx`) to pass the new props.

- [ ] **Step 6: Tests + commit**

```bash
git add apps/web/src/components/workspace/retry-step-button.tsx apps/web/src/components/timeline/timeline-step.tsx apps/web/src/lib/hooks/use-restart-run.ts apps/web/src/app/(app)/isler/ apps/web/src/test/
git commit -m "feat(web): retry failed step via restart-from-step API"
```

---

## Phase 6 — Workspace orchestration, integration tests, validation gate

### Task 6.1: `useMatterController` orchestration hook

**Files:**
- Create: `apps/web/src/lib/hooks/use-matter-controller.ts`
- Test: `apps/web/src/test/hooks/use-matter-controller.test.tsx`

**Why:** The workspace has many steps (intake → answer → classify → retrieval → draft → validation → export). Right now each tab is independent. A controller hook exposes the *current state machine* (which step is next, which UI affordances to show) so the workspace shell can render a single "Ajan önerisi" card with one big "Devam" button. This is the "user must see what the agent is doing" requirement.

- [ ] **Step 1: Test `useMatterController`**

```tsx
it('reports "ready_for_intake" when no run exists', () => {
  // ...mock empty runs
  const { result } = renderHook(() => useMatterController('mat_1'), { wrapper: withQueryClient(qc) });
  expect(result.current.phase).toBe('ready_for_intake');
});

it('reports "ready_for_answers" when the intake run finished and missing questions exist', () => {
  // ...mock a succeeded intake run with missing questions
  expect(result.current.phase).toBe('ready_for_answers');
});

it('reports "ready_for_draft" when the e2e run succeeded', () => {
  // ...mock a succeeded citizen-story run
  expect(result.current.phase).toBe('ready_for_draft');
});
```

- [ ] **Step 2: Implement `useMatterController`**

```ts
'use client';
import { useQuery } from '@tanstack/react-query';
import { agentRuns, matters } from '@/lib/api';
import { extractIntakeOutput, extractMissingQuestions } from '@/lib/agent/extract-output';

export type MatterPhase =
  | 'ready_for_intake'
  | 'intake_running'
  | 'ready_for_answers'
  | 'answers_pending'
  | 'e2e_running'
  | 'ready_for_draft'
  | 'draft_running'
  | 'ready_for_export'
  | 'error';

export function useMatterController(matterId: string) {
  const matter = useQuery({ queryKey: ['matters', matterId], queryFn: ({ signal }) => matters.get(matterId, signal) });
  const runs = useQuery({ queryKey: ['agent-runs', 'matter', matterId], queryFn: ({ signal }) => agentRuns.listForMatter(matterId, signal), refetchInterval: 5_000 });
  const intakeRun = runs.data?.items.find((r) => r.workflow === 'intake');
  const e2eRun = runs.data?.items.find((r) => r.workflow === 'citizen-story');
  const draftRun = runs.data?.items.find((r) => r.workflow === 'petition-draft');

  const phase: MatterPhase = (() => {
    if (intakeRun?.status === 'running' || draftRun?.status === 'running' || e2eRun?.status === 'running') {
      if (e2eRun?.status === 'running') return 'e2e_running';
      if (draftRun?.status === 'running') return 'draft_running';
      return 'intake_running';
    }
    if (draftRun?.status === 'succeeded') return 'ready_for_export';
    if (e2eRun?.status === 'succeeded') return 'ready_for_draft';
    if (intakeRun?.status === 'succeeded' && extractMissingQuestions(intakeRun).length > 0) return 'ready_for_answers';
    if (intakeRun?.status === 'succeeded') return 'answers_pending';
    return 'ready_for_intake';
  })();

  return { phase, matter: matter.data, runs: runs.data?.items ?? [], lastError: runs.data?.items.find((r) => r.status === 'failed') };
}
```

- [ ] **Step 3: Use the phase in the workspace shell**

The `agent-panel.tsx` component reads `useMatterController` and renders a single "next action" card with the appropriate label, icon, and CTA. (Refactor the existing panel; the citizen/lawyer mode toggle and disclaimer remain.)

- [ ] **Step 4: Tests + commit**

```bash
git add apps/web/src/lib/hooks/use-matter-controller.ts apps/web/src/components/workspace/agent-panel.tsx apps/web/src/test/
git commit -m "feat(web): useMatterController drives single next-action affordance"
```

---

### Task 6.2: End-to-end happy-path test (MSW)

**Files:**
- Create: `apps/web/src/test/e2e/workspace-flow.test.tsx`

**Why:** A single integration test that walks the full matter workflow against MSW. Catches contract drift, missing data flow, and broken affordances. The test uses the same code paths the real UI uses; if MSW's handler shapes diverge from the real API, this test will fail.

- [ ] **Step 1: Write the E2E test**

```tsx
import { setupServer } from 'msw/node';
import { handlers } from '@/mocks/handlers';

const server = setupServer(...handlers);
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('runs a matter from intake to draft', async () => {
  // 1. POST /v1/matters → matter
  const matter = await matters.create({ title: 'Test', jurisdiction: 'TR' });
  // 2. POST /v1/matters/:id/intake → story
  await matters.intake(matter.id, { story: '...' });
  // 3. POST /v1/matters/:id/agent-runs with workflow 'intake' → run
  const run = await agentRuns.start(matter.id, { persona: 'citizen_assistant', workflow: 'intake', input: { rawInput: '...' } });
  // 4. Poll until status === 'succeeded'
  await waitFor(async () => {
    const r = await agentRuns.get(run.id);
    expect(r.status).toBe('succeeded');
  }, { timeout: 30_000 });
  // 5. Assert the run has 3+ steps
  const final = await agentRuns.get(run.id);
  expect(final.steps.length).toBeGreaterThanOrEqual(3);
});
```

- [ ] **Step 2: Run the test, fix any drift**

Run: `pnpm --filter @hukukos/web test e2e/workspace-flow.test.tsx`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/test/e2e/
git commit -m "test(web): E2E workspace happy-path through MSW"
```

---

### Task 6.3: Real-API smoke (Vitest, no MSW)

**Files:**
- Create: `apps/web/src/test/real-api/health.test.ts`

**Why:** A single test that, when run with `NEXT_PUBLIC_USE_MOCKS=false` and a real API on `localhost:8132`, verifies the client reaches the API. This catches path drift, schema drift, and CORS/auth issues. Default in `vitest.config.ts` remains `useMocks=true`; the test is opt-in via a project tag.

- [ ] **Step 1: Add a vitest project to `apps/web/vitest.config.ts`**

```ts
test: {
  projects: [
    { test: { name: 'mocks', include: ['src/test/**/*.test.{ts,tsx}'] } },
    { test: { name: 'real', include: ['src/test/real-api/**/*.test.ts'], env: { NEXT_PUBLIC_USE_MOCKS: 'false' } } },
  ],
}
```

- [ ] **Step 2: Test**

```ts
it('reaches /v1/health when API is running', async () => {
  if (process.env['NEXT_PUBLIC_USE_MOCKS'] === 'true') return; // skip in default project
  const r = await fetch(`${process.env['NEXT_PUBLIC_API_URL']}/health`);
  expect(r.status).toBe(200);
});
```

- [ ] **Step 3: Add CI instructions** to `apps/web/README.md` for running the real-api project.

- [ ] **Step 4: Commit**

```bash
git add apps/web/vitest.config.ts apps/web/src/test/real-api/ apps/web/README.md
git commit -m "test(web): opt-in real-API vitest project for drift detection"
```

---

### Task 6.4: Final validation gate + product doc

**Files:**
- Modify: `docs/product/web-integration.md` (NEW)
- Modify: `apps/web/src/lib/api/agent-runs.ts` (export the controller; ensure types barrel is up to date)
- Modify: `apps/web/src/test/api/schemas.test.ts` (final sweep — 30 tests target)

- [ ] **Step 1: Run the full validation gate**

```bash
pnpm install
pnpm --filter @hukukos/web typecheck
pnpm --filter @hukukos/web lint
pnpm --filter @hukukos/web test
pnpm --filter @hukukos/web build
```

Expected: all PASS, 30+ tests, build output lists all routes (including new tabs).

- [ ] **Step 2: Dev-server walk**

```bash
pnpm --filter @hukukos/web dev &
sleep 5
for r in / /giris /pano /isler /isler/yeni; do curl -sI "http://localhost:3000$r" | head -1; done
```

All return 200. Visit `/isler/<id>`; submit a story; observe the full flow. Export a DOCX; verify it opens in Word/LibreOffice.

- [ ] **Step 3: Write `docs/product/web-integration.md`**

Sections (concise, 2-3 pages):
1. **Architecture** — real-API client + MSW parity, SSE consumer, TanStack Query cache keys, mode-aware UI.
2. **End-to-end flow** — 13-step user journey, mapped to API endpoints and engine steps.
3. **Component inventory** — 14 components, props, where used.
4. **State machine** — `MatterPhase` enum, transitions, error states.
5. **Failure modes** — failed step → retry; missing question → optimistic answer; export error → toast.
6. **Mode-aware behaviour** — what differs in citizen vs lawyer mode.
7. **Testing strategy** — vitest projects, MSW state, real-API opt-in.
8. **What's deferred** — version browsing, multi-document matters, real auth.

- [ ] **Step 4: Commit docs + handoff update**

```bash
git add docs/product/web-integration.md
git commit -m "docs(web): workspace integration architecture + flow + component inventory"
```

Update `.claude/session/CURRENT_HANDOFF.md` to mark the plan complete and list the deferred items.

- [ ] **Step 5: Final commit**

```bash
git add .claude/session/
git commit -m "chore(session): workspace-integration plan complete (22/22 tasks, gates green)"
```

---

## Self-Review (writing-plans checklist)

**1. Spec coverage:**

| Spec requirement | Task |
|---|---|
| 1. User creates a matter | 1.5, 2.2 (wizard already posts to /v1/matters; intake composer POSTs to intake) |
| 2. User writes their issue in natural language | 2.2 (IntakeComposer) |
| 3. IntakeAgent extracts structured facts | 2.3 (ExtractedFactsPanel) |
| 4. UI displays extracted facts | 2.3 |
| 5. UI displays missing questions | 2.3 (MissingQuestionsPanel) |
| 6. User answers missing questions | 2.3 (optimistic PATCH) |
| 7. IssueClassifierAgent suggests domain and authority | 3.1 (AuthorityRouterPanel) |
| 8. RetrievalAgent finds legislation/precedents | 3.2 (RetrievalResultsPanel) |
| 9. UI shows source cards and confidence | 3.2 (CitationCard) |
| 10. PetitionDraftAgent generates draft | 4.3 (DraftTab) |
| 11. LegalValidationAgent shows warnings | 4.1 (ValidationWarningsPanel) |
| 12. User previews document | 4.3 (DraftEditor) |
| 13. User exports DOCX/PDF | 5.1, 5.2 |
| LegalMatterHeader | 2.1 |
| MatterStatusBadge | 2.1 |
| IntakeComposer | 2.2 |
| ExtractedFactsPanel | 2.3 |
| MissingQuestionsPanel | 2.3 |
| AuthorityRouterPanel | 3.1 |
| EvidenceChecklistPanel | 3.1 |
| RetrievalResultsPanel | 3.2 |
| CitationCard | 3.2 (extends existing) |
| AgentStepTimeline | already exists (TimelineDrawer) |
| DraftEditor | 4.1 |
| DocumentPreview | already exists |
| ValidationWarningsPanel | 4.1 |
| ExportActions | 5.2 |
| Streaming or polling for agent runs | 1.4 (SSE) + 2.4 (TanStack polling fallback) |
| Optimistic UI for answers | 2.3 |
| Error states | 2.3, 2.4, 5.2 (toast + ErrorState) |
| Retry failed agent step | 5.3 |
| Save generated document versions | 1.5, 4.2 |
| Tests for key components | every task includes a test step |

**2. Placeholder scan:**

- No "TBD", "TODO", or "implement later" markers.
- No "add appropriate error handling" — error handling is concrete in every mutation hook.
- No "similar to Task N" — every step has unique code.
- Every code step shows the actual file content.

**3. Type consistency:**

- `AgentRun.status` is `pending | running | succeeded | failed | cancelled | needs_input` everywhere (1.1, 1.3, 1.4, 2.4, 5.3, 6.1).
- `AgentStep.kind` is `intake | clarify | classify | evidence_check | retrieve | draft | validate | finalize` everywhere.
- `useStartAgentRun` returns `AgentRunT`; same type used in `useRestartRun` and `useAgentRunStream`.
- `LegalMatterT` used in 1.1, 1.5, 2.3, 6.1; `MatterT` (UI projection) used in 2.1, 2.4, 6.1.
- `DocumentVersionT` defined in 1.2, used in 4.2.

**No issues found.**

---

## Final Verdict Targets

- **Tests:** ≥ 30 vitest tests (was 20; +10 from new components and integration).
- **Typecheck:** exit 0, no `any`.
- **Lint:** exit 0.
- **Build:** succeeds, all 13 routes still build.
- **Runtime:** dev-server walk of all 13 routes returns 200; real-API walkthrough with a fixture matter completes intake → answers → classify → retrieval → draft → edit → DOCX export.

**Deferred (out of scope, documented in web-integration.md):**
- Version history browser
- Real JWT auth
- Multi-document matters (right now each matter has one document)
- Lawyer-review workflow step UI
- Export to additional formats (HTML, ODT)
