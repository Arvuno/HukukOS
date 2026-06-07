# HukukOS Precedent Analyst — Design Spec

**Status:** Draft for review
**Date:** 2026-06-07
**Author:** Claude (brainstorming)
**Scope:** Backend (`packages/rag`, `packages/agent-engine`, `packages/database`, `apps/api`) + Web (`apps/web`)

---

## 1. Context

HukukOS already has the **plumbing** for precedent analysis:

- `PrecedentRepository` in `@hukukos/rag` returns `PrecedentRow[]` (court, chamber, decision number, case number, decision date, title, summary, full text, canonical URL).
- `RetrievalService.searchPrecedents(query, filters)` and `retrieveForMatter(matter)` already return `RetrievalResultRow[]` with `kind: 'precedent'`, `court`, `chamber`, `date`, `compositeScore`, `confidence.flags`, and a rich `Citation`.
- `legal-sources` adapters for **Yargıtay**, Danıştay, AYM exist (we will use Yargıtay only for v1).
- A `retrieval` workflow in `@hukukos/agent-engine` already retrieves both statutes and precedents.

What we **do not** have is the **product** around precedents:

- No lawyer-facing UI to search, compare, group, and reason about precedents.
- No way to *attach* a precedent to a matter (the matter's `precedents[]` field is read-only intake metadata today).
- No way for a lawyer to mark a precedent as useful / not useful.
- No *structured* legal research memo generation.
- No dedicated workflow that takes a matter's facts and returns a per-precedent "why is this relevant" + "matched facts / differences" analysis.

The current `retrieval` workflow treats statutes and precedents identically and surfaces them in a single generic `RetrievalResultsPanel`. Lawyers need a **distinct phase** for precedent work because the lawyer's mental model is different: "I have a Yargıtay kararı, here are the facts of my matter — how does this kararı apply?"

This spec adds that phase end-to-end.

---

## 2. Goals & Non-Goals

### Goals (v1)

1. **A new top-level "İçtihat" tab** in the matter workspace, lawyer-only.
2. **7 new UI components** — 5 user-required (`PrecedentSearchPanel`,
   `PrecedentComparisonCard`, `PrecedentRelevanceMeter`, `ResearchMemoPreview`,
   `AttachToMatterButton`) plus 2 supporting (`SourceFeedbackBar`, `PrecedentWorkspace`).
   All have full state coverage (empty / loading / error / success / skeleton).
3. **2 new agent workflows**: `precedent-analysis` and `research-memo`.
4. **6 new API routes** under `/v1/`.
5. **2 new DB tables** with repositories: `precedent_feedback`, `matter_precedents`.
6. **Yargıtay only** for v1 (matches the existing `yargitay.ts` adapter).
7. **No overstatement**: enforced at the prompt level **and** at the output validator level. If metadata is missing, the UI says "metadata unavailable". If no direct precedent exists, the UI says so.
8. **No invented citations**: every precedent field comes from `PrecedentRow`; no synthetic case numbers.
9. **Tests**: ≥ 30 new tests across pure functions, workflows, API, repos, hooks, components, and E2E.

### Non-Goals (deferred)

- Danıştay, AYM, İstinaf, AYİM (Yargıtay only).
- Re-ranking the precedent repository based on feedback (we store feedback but do not yet feed it back into RAG weights).
- Multi-language memo (Turkish only).
- Bulk attach of multiple precedents at once (single-attach only).
- Memo export to DOCX (the existing `document-generator` could add this later).
- New external API integration to Yargıtay (the existing adapter / fixture is reused).

---

## 3. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  apps/web — new İçtihat tab (/isler/:id/ictihat)                │
│   PrecedentSearchPanel  PrecedentComparisonCard                 │
│   PrecedentRelevanceMeter  ResearchMemoPreview  AttachToMatter  │
└───────────────────────────┬─────────────────────────────────────┘
                            │  TanStack Query + Zod schemas
┌───────────────────────────▼─────────────────────────────────────┐
│  apps/api — 6 new routes in routes/precedents.ts                │
│   POST /v1/precedents/search                                    │
│   POST /v1/matters/:id/precedent-analysis   (creates AgentRun)  │
│   POST /v1/matters/:id/research-memo         (creates AgentRun)  │
│   POST /v1/matters/:id/precedents/attach                        │
│   POST /v1/matters/:id/precedents/:precedentId/feedback         │
│   GET   /v1/matters/:id/precedents                              │
└───────────────────────────┬─────────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│  packages/agent-engine — 2 new workflows                         │
│   precedent-analysis:  search → group → compare → explain → fin  │
│   research-memo:       gather → draft-sections → finalize        │
│   (reuses existing RagRetrieveTool + StubLlmProvider)           │
└───────────────────────────┬─────────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│  packages/rag — extend RetrievalService                         │
│   searchPrecedents (exists)  + new helpers:                     │
│   compareToMatter (deterministic overlap)                       │
│   deriveCautionFlags (reuses existing confidence flags)         │
│   buildMemoContext (assembles structured memo input)            │
└───────────────────────────┬─────────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│  packages/database — 2 new tables + repos                        │
│   precedent_feedback(matter_id, precedent_id, user_id,          │
│                       useful, note?, created_at)                │
│   matter_precedents(matter_id, precedent_id, added_by,          │
│                      note?, attached_at)                        │
│   PrecedentFeedbackRepository, MatterPrecedentsRepository       │
└─────────────────────────────────────────────────────────────────┘
```

**Key design rules:**

- **Lawyer-only**: every new route guarded by `requirePermission('cases:read')` for read and a new `precedents:write` permission for attach/feedback. UI gated by `useMode().isLawyer` at the tab level.
- **No new external integration** — reuses `Yargıtay` adapter, `PrecedentRepository`, `RagRetrieveTool`, `StubLlmProvider`.
- **Two new workflows** follow the existing pattern (id, description, personas, steps with `invoke: 'tool' | 'llm' | 'finalize'`, Zod schemas).
- **Anti-overstatement**: enforced in two places (prompt + output validator) — see §7.

---

## 4. Data Model

### 4.1 New Drizzle tables (`packages/database/src/schema.ts`)

```typescript
// Source feedback — lawyer rates a precedent
precedent_feedback: {
  id: uuid PK
  matter_id: uuid FK -> matters.id  ON DELETE CASCADE
  precedent_id: uuid                 // no FK — precedents live in legal-sources adapter
  user_id: uuid FK -> users.id
  useful: boolean                    // true = useful, false = not useful
  note: text NULL
  created_at: timestamptz DEFAULT now()
  UNIQUE(matter_id, precedent_id, user_id)
}

// Matter <-> precedent link (attach/detach)
matter_precedents: {
  matter_id: uuid FK -> matters.id   ON DELETE CASCADE
  precedent_id: uuid
  added_by: uuid FK -> users.id
  note: text NULL                    // optional lawyer note
  attached_at: timestamptz DEFAULT now()
  PRIMARY KEY (matter_id, precedent_id)
}
```

Indexes: `(matter_id)`, `(user_id)` on `precedent_feedback`; `(matter_id)` on `matter_precedents`.

Migration: `packages/database/migrations/0007_precedent_feedback_and_matter_precedents.sql`.

### 4.2 New Zod schemas (`packages/agent-engine/src/workflows/precedent-analysis.ts`)

```typescript
const ComparedFact = z.object({
  text: z.string(),                          // verbatim from matter or precedent
  source: z.enum(['matter', 'precedent']),
  overlapScore: z.number().min(0).max(1),    // 0 = no overlap, 1 = identical
});

const AnalyzedPrecedent = z.object({
  id: z.string(),
  court: z.string(),
  chamber: z.string().optional(),
  decisionNumber: z.string(),
  caseNumber: z.string().optional(),
  decisionDate: z.string(),                 // ISO
  title: z.string(),
  topic: z.string(),                        // derived (Yargıtay dairesi + first line)
  summary: z.string(),
  matchedFacts: z.array(ComparedFact),
  differences: z.array(ComparedFact),
  relevanceScore: z.number().min(0).max(1),
  relevanceBreakdown: z.object({            // for the relevance meter
    relevance: z.number(),
    authority: z.number(),
    freshness: z.number(),
    overlap: z.number(),                    // bonus 0..0.2 from compare
  }),
  cautionFlags: z.array(ConfidenceFlag),    // reuses existing type from @hukukos/rag
  narrativeExplanation: z.string(),         // LLM, ≤500 chars, cautious
  sourceUrl: z.string().url().optional(),
});

const PrecedentAnalysis = z.object({
  precedents: z.array(AnalyzedPrecedent),
  grouped: z.object({                        // for the GroupBy UI
    byChamber: z.record(z.string(), z.array(z.string())),  // chamber -> [ids]
    byTopic: z.record(z.string(), z.array(z.string())),
  }),
  agentConfidence: z.number().min(0).max(1),
  caveats: z.array(z.string()),               // global warnings
});

const ResearchMemoSection = z.object({
  title: z.enum([
    'Olay Özeti',
    'Hukuki Sorun',
    'Uygulanacak İçtihatlar',
    'Karşıt Görüşler',
    'Eksik Bilgi / Netleştirilmesi Gerekenler',
    'Sonuç ve Öneri',
  ]),
  body: z.string(),
  citedPrecedentIds: z.array(z.string()),     // inline citations
});

const ResearchMemo = z.object({
  title: z.string(),
  sections: z.array(ResearchMemoSection),
  generatedAt: z.string(),                    // ISO
  agentConfidence: z.number().min(0).max(1),
});
```

### 4.3 New repositories

```typescript
// packages/database/src/repositories/precedent-feedback.ts
class PrecedentFeedbackRepository {
  upsert(input: { matterId, precedentId, userId, useful, note? }): Promise<Result<PrecedentFeedbackRow, HukukOSError>>;
  listForMatter(matterId: string): Promise<Result<PrecedentFeedbackRow[], HukukOSError>>;
  listForUser(userId: string): Promise<Result<PrecedentFeedbackRow[], HukukOSError>>;
}

// packages/database/src/repositories/matter-precedents.ts
class MatterPrecedentsRepository {
  attach(input: { matterId, precedentId, addedBy, note? }): Promise<Result<MatterPrecedentRow, HukukOSError>>;
  detach(matterId: string, precedentId: string): Promise<Result<void, HukukOSError>>;
  listForMatter(matterId: string): Promise<Result<MatterPrecedentRow[], HukukOSError>>;
}
```

---

## 5. API Contract

All routes under `/v1/`. Lawyer-only — `requirePermission('cases:read')` for read, `requirePermission('precedents:write')` for write. Errors follow the project standard `{ code, message, details, requestId }`.

```http
POST /v1/precedents/search
  Body:  { query: string, court?: 'Yargıtay' = 'Yargıtay',
           chamber?: string, dateFrom?: ISODate, dateTo?: ISODate,
           limit?: 1..50 = 20, offset?: 0..N = 0 }
  200:   { items: RetrievalResultRow[] /* kind=precedent */,
           total: number, confidence: ConfidenceReport }
  Notes: No matter scope. Pure search. Reuses RetrievalService.searchPrecedents.

POST /v1/matters/:id/precedent-analysis
  Body:  { query?: string,                // optional — uses matter facts if absent
           chamber?: string, dateFrom?: ISODate, dateTo?: ISODate,
           limit?: 1..20 = 10 }
  202:   { runId: string, status: 'queued' }
  Stream: SSE on existing /v1/agent-runs/:runId/events
  Notes: Creates AgentRun with workflowId='precedent-analysis'.
         Final step stores PrecedentAnalysis in agent_run.output.

POST /v1/matters/:id/research-memo
  Body:  { title?: string,                // defaults to "İçtihat Araştırması — {matter.title}"
           topic?: string,                // optional research question
           precedentIds?: string[]        // optional — restrict to these
         }
  202:   { runId: string, status: 'queued' }
  Stream: SSE on existing /v1/agent-runs/:runId/events
  Notes: Creates AgentRun with workflowId='research-memo'.
         Final step stores ResearchMemo in agent_run.output.

POST /v1/matters/:id/precedents/attach
  Body:  { precedentId: string, note?: string }
  200:   { matterId, precedentId, attachedAt }
  409:   if already attached (idempotent — re-attach updates note)
  Notes: Inserts into matter_precedents.

POST /v1/matters/:id/precedents/:precedentId/feedback
  Body:  { useful: boolean, note?: string }
  200:   { matterId, precedentId, useful, createdAt }
  Notes: UPSERT into precedent_feedback (UNIQUE on matter+precedent+user).

GET   /v1/matters/:id/precedents
  200:   { items: MatterPrecedentRow[] }   // joined with precedent metadata
  Notes: Lists attached precedents for the matter. Powers the
         `useAttachedPrecedents` hook used by ResearchMemoPreview.
```

**`PrecedentAnalysis` shape (returnable via `GET /v1/agent-runs/:runId`):** exactly the Zod schema in §4.2.

**New permission:** add `precedents:write` to the permission enum in `packages/auth/src/permissions.ts`. Lawyer role gets it; citizen role does not.

---

## 6. Workflow Internals

### 6.1 `precedent-analysis` workflow

```typescript
// packages/agent-engine/src/workflows/precedent-analysis.ts
{
  id: 'precedent-analysis',
  description: 'Search, group, compare, and explain precedents for a matter.',
  personas: ['lawyer_co_pilot', 'precedent_analyst'],
  steps: [
    // 1. search — uses existing RagRetrieveTool with kind=precedent
    { id: 'search', kind: 'retrieve', invoke: 'tool', tool: 'rag-retrieve',
      input: { query: '{{input.queryOrMatter}}', kinds: ['precedent'],
               court: 'Yargıtay', chamber: '{{input.chamber}}',
               dateFrom: '{{input.dateFrom}}', dateTo: '{{input.dateTo}}',
               limit: '{{input.limit}}' },
      tags: ['audience:lawyer'] },

    // 2. group — deterministic, no LLM
    { id: 'group', kind: 'analyze', invoke: 'tool', tool: 'group-precedents',
      input: { rows: '{{steps.search.rows}}' },
      tags: ['audience:lawyer'] },

    // 3. compare — deterministic, no LLM. The engine loads the matter
    //    from `input.matterId` via the existing MatterRepository dependency
    //    before this step runs (engine step 0, not shown in the workflow).
    { id: 'compare', kind: 'analyze', invoke: 'tool', tool: 'compare-to-matter',
      input: { precedents: '{{steps.search.rows}}',
               matter: '{{input.matter}}' },
      tags: ['audience:lawyer'] },

    // 4. explain — single LLM step, conservative prompt
    { id: 'explain', kind: 'review', invoke: 'llm',
      system: PRECEDENT_EXPLAIN_SYSTEM_PROMPT,  // strict anti-overstatement rules
      prompt: PRECEDENT_EXPLAIN_USER_PROMPT,
      schema: PrecedentExplanationSchema,      // Zod: { perPrecedent: [{id, narrative}] }
      tags: ['audience:lawyer', 'gate:lawyer-required'] },

    // 5. validate — output validator (anti-overstatement)
    { id: 'validate', kind: 'review', invoke: 'finalize', from: 'explain',
      validator: validateNarrative },          // throws NarrativeOverreachError

    // 6. finalize — assemble PrecedentAnalysis output
    { id: 'finalize', kind: 'analyze', invoke: 'finalize', from: 'validate' },
  ]
}
```

### 6.2 `research-memo` workflow

```typescript
{
  id: 'research-memo',
  description: 'Generate a structured legal research memo from attached precedents.',
  personas: ['lawyer_co_pilot'],
  steps: [
    { id: 'gather', kind: 'analyze', invoke: 'tool', tool: 'gather-attached-precedents',
      input: { matterId: '{{input.matterId}}' } },  // SELECT from matter_precedents
    { id: 'draft-sections', kind: 'draft', invoke: 'llm',
      system: RESEARCH_MEMO_SYSTEM_PROMPT,  // section-by-section template
      prompt: RESEARCH_MEMO_USER_PROMPT,
      schema: ResearchMemoSchema,            // { sections: [{title, body, citations: [precedentId]}] }
      tags: ['audience:lawyer', 'gate:lawyer-required'] },
    { id: 'finalize', kind: 'analyze', invoke: 'finalize', from: 'draft-sections' },
  ]
}
```

### 6.3 New deterministic tools (`packages/agent-engine/src/workflows/tools.ts`)

```typescript
const GroupPrecedentsTool = defineTool({
  name: 'group-precedents',
  input:  z.object({ rows: z.array(PrecedentRow) }),
  output: z.object({ byChamber: z.record(z.string(), z.array(z.string())),
                     byTopic:   z.record(z.string(), z.array(z.string())) }),
  invoke: ({ rows }) => groupPrecedents(rows),  // pure function, deterministic
});

const CompareToMatterTool = defineTool({
  name: 'compare-to-matter',
  input:  z.object({ precedents: z.array(PrecedentRow), matter: MatterRef }),
  output: z.array(ComparedFactBundle),  // per-precedent matchedFacts + differences
  invoke: ({ precedents, matter }) => compareToMatter(precedents, matter),
});

const GatherAttachedPrecedentsTool = defineTool({
  name: 'gather-attached-precedents',
  input:  z.object({ matterId: z.string().uuid() }),
  output: z.array(PrecedentRow),
  invoke: async ({ matterId }, ctx) => {
    const r = await ctx.deps.matterPrecedents.listForMatter(matterId);
    if (!r.ok) return [];
    const ids = r.value.map((m) => m.precedentId);
    const p = await ctx.deps.precedents.byIds(ids);
    return p.ok ? p.value : [];
  },
});
```

### 6.4 `compareToMatter` algorithm (deterministic, in `packages/rag/src/pipeline/`)

1. Tokenize matter facts and precedent summary (lowercase, strip Turkish + English stop-words, light stemming).
2. Compute per-fact Jaccard overlap; threshold ≥ 0.20 → `matchedFacts`; < 0.20 → `differences`.
3. Boost `relevanceScore` by `0.2 × matchedFacts.length / max(matchedFacts.length, 1)` (capped 0..0.2).
4. Carry through existing RAG `compositeScore` and `flags`.

### 6.5 Prompt for `explain` step (cautious narrative)

```text
SYSTEM: Sen HukukOS içtihat analiz asistanısın. Görevin: belirli bir Yargıtay
kararının, bir hukuk işine ne ölçüde uygulanabilir olduğunu TARAFSIZ ve
ÖLÇÜLÜ biçimde açıklamak.

Kurallar:
- Eşleşen olay sayısı 0 ise "doğrudan olay örtüşmesi yoktur" de.
- relevanceScore 0.30'un altındaysa "sınırlı ilgi" de.
- "kesin uygulanır", "emsal teşkil eder", "doğrudan uygulanabilir" gibi
  iddialarda BULUNMA.
- Her açıklama en fazla 2 cümle, max 500 karakter.
- Emin olmadığın konuda "netleştirilmesi gerekir" ifadesini kullan.
- Sadece sağlanan karar metnine dayan; dış bilgi ekleme.
```

---

## 7. Anti-Overstatement Enforcement (Defense in Depth)

### 7.1 Prompt contract
The `explain` step's system prompt forbids phrases like "kesin uygulanır", "emsal teşkil eder", "doğrudan uygulanabilir". A constant `FORBIDDEN_NARRATIVE_PHRASES` is exported from the workflow file so it can be referenced in tests.

### 7.2 Output validator
A new `validateNarrative()` post-processor in `packages/agent-engine/src/workflows/precedent-analysis.ts`:

```typescript
export const FORBIDDEN_NARRATIVE_PHRASES = [
  'kesin uygulanır',
  'kesinlikle uygulanır',
  'emsal teşkil eder',
  'doğrudan uygulanabilir',
  'uygulanması zorunludur',
  'bağlayıcıdır',
] as const;

export class NarrativeOverreachError extends Error {
  constructor(public readonly phrase: string, public readonly precedentId: string) {
    super(`Narrative contains forbidden phrase "${phrase}" for precedent ${precedentId}`);
    this.name = 'NarrativeOverreachError';
  }
}

export function validateNarrative(analysis: PrecedentAnalysis): PrecedentAnalysis {
  for (const p of analysis.precedents) {
    if (p.narrativeExplanation.length > 500) {
      throw new NarrativeOverreachError('length>500', p.id);
    }
    for (const phrase of FORBIDDEN_NARRATIVE_PHRASES) {
      if (p.narrativeExplanation.toLowerCase().includes(phrase)) {
        throw new NarrativeOverreachError(phrase, p.id);
      }
    }
    if (!p.cautionFlags.every((f) => CONFIDENCE_FLAGS.includes(f))) {
      throw new NarrativeOverreachError('invalid-caution-flag', p.id);
    }
  }
  return analysis;
}
```

The engine catches `NarrativeOverreachError` and marks the run `failed` with that code. The structured fields (matchedFacts, scores, flags) are still saved — only the narrative is dropped.

---

## 8. UI Components

All components live in `apps/web/src/components/precedent/`, lawyer-only (gated at the tab level by `useMode().isLawyer`). New page at `apps/web/src/app/(app)/isler/[matterId]/ictihat/page.tsx`. New nav item in `matter-nav.tsx` ("İçtihat").

### 8.1 Component inventory

| Component | Purpose | Data source |
|---|---|---|
| `PrecedentSearchPanel` | Query input + filters (chamber, date range) + result list grouped by chamber/topic. **This is the entry point.** | `usePrecedentSearch` hook → `POST /v1/precedents/search` |
| `PrecedentComparisonCard` | Per-precedent card: court, chamber, decision date, case number, decision number, topic, summary, matchedFacts, differences, caution flags, narrative. | Reads from `useAgentRun(runId)` for the analysis run |
| `PrecedentRelevanceMeter` | Visual 0–100 bar with breakdown (relevance / authority / freshness / overlap) and tier label (high/medium/low/limited). | Receives `relevanceBreakdown` as a prop |
| `ResearchMemoPreview` | Renders memo sections with inline citations. Each section is collapsible. Cites clickable → reopens the precedent card. | Reads from `useAgentRun(runId)` for the memo run |
| `AttachToMatterButton` | Toggle attach; opens a small dialog for a note. Disabled if already attached (shows "attached ✓" instead). | `useAttachPrecedent` mutation |
| `SourceFeedbackBar` | Two buttons (useful / not useful) + optional note textarea. Shown below each ComparisonCard. | `usePrecedentFeedback` mutation |
| `PrecedentWorkspace` | Page-level composition (mirrors the existing `Workspace` pattern). | wires the above |

### 8.2 `PrecedentComparisonCard` field contract (per user spec)

The card MUST surface:
- ✅ court
- ✅ chamber
- ✅ decision date
- ✅ case number
- ✅ decision number
- ✅ topic
- ✅ summary
- ✅ matched facts
- ✅ differences
- ✅ relevance score
- ✅ caution flags
- ✅ source URL (if available)

**Missing-metadata rule:** if `caseNumber`, `decisionNumber`, or `chamber` is `null` from the adapter, render a muted "metadata unavailable" badge — never invent a placeholder. If `summary` is missing, show a 1-line truncation of `fullText` with the same badge.

**Empty-result rule:** if `analyze` returns 0 precedents, the panel shows: "Bu iş için doğrudan bir Yargıtay kararı bulunamadı. Daha geniş bir sorgu deneyin veya filtreleri gevşetin." — never claims "no precedents exist" globally.

### 8.3 New hooks (`apps/web/src/lib/hooks/precedent-hooks.ts`)

| Hook | Wraps | Notes |
|---|---|---|
| `usePrecedentSearch` | `useMutation` → `POST /v1/precedents/search` | Mirror of `use-retrieval.ts` |
| `usePrecedentAnalysis(matterId)` | `useMutation` → `POST /v1/matters/:id/precedent-analysis` → returns `runId` | |
| `useResearchMemo(matterId)` | `useMutation` → `POST /v1/matters/:id/research-memo` → returns `runId` | |
| `useAttachPrecedent(matterId)` | `useMutation` → `POST /v1/matters/:id/precedents/attach` | |
| `usePrecedentFeedback(matterId, precedentId)` | `useMutation` → `POST /v1/matters/:id/precedents/:precedentId/feedback` | |
| `useAttachedPrecedents(matterId)` | `useQuery` → `GET /v1/matters/:id/precedents` (new) | Lists `matter_precedents` rows |
| `useAgentRun(runId)` | existing | Reused to stream the analysis / memo runs via SSE |

### 8.4 States for every interactive surface

Every component defines all 5 states (empty / loading / error / success / skeleton), matching the project's existing pattern (`IntakeComposer`, `DraftEditor`).

---

## 9. Error Handling

| Failure | HTTP / surface | UX |
|---|---|---|
| No precedents found (empty result set) | 200, `items: []` | Panel: "Bu iş için doğrudan bir Yargıtay kararı bulunamadı…" |
| LLM explain step times out | Run marked `failed`, error: `EXPLAIN_TIMEOUT` | Card shows narrative as "—" + tooltip: "Açıklama üretilemedi" |
| LLM returns invalid JSON (schema mismatch) | Run `failed`, `SCHEMA_MISMATCH` | Same as above; the structured fields (matchedFacts, score) are still shown because they're deterministic |
| Narrative overreach (forbidden phrase) | Run `failed`, `NARRATIVE_OVERREACH` | Same as above; structured fields still shown |
| Precedent metadata missing | 200, fields null | "metadata unavailable" badge (per user spec) |
| Attach duplicate | 409 `ALREADY_ATTACHED` | Button shows "attached ✓" + "Bağlı notu düzenle" affordance |
| Feedback rate limit | 429 | Toast: "Çok sık geri bildirim — lütfen bekleyin" |
| Stale Yargıtay data (cached row) | Existing `outdated_source` flag surfaces in `cautionFlags` | Yellow badge: "Eski tarihli karar — güncel mevzuatla karşılaştırın" |
| Conflicting precedents in matter | Existing `conflicting_source` flag | Red badge: "Bu işe bağlı başka kararlarla çelişebilir" |

All errors follow the project standard: `{ code, message, details, requestId }`. The `requestId` is wired into the existing `registerRequestId` + `registerErrorHandler` middleware — no new error infrastructure.

---

## 10. Testing

| Layer | Tool | Target |
|---|---|---|
| **Pure functions** in `packages/rag/src/pipeline/` | vitest (already configured) | `groupPrecedents()`, `compareToMatter()`, `deriveCautionFlags()` — unit tests with fixture rows |
| **Workflows** in `packages/agent-engine/src/workflows/` | vitest | Step schema validation, `validateNarrative()`, prompt template rendering |
| **API routes** in `apps/api/src/routes/precedents.ts` | vitest + fastify inject | Status codes, validation errors, permission gates, `StubLlmProvider` end-to-end run producing a `PrecedentAnalysis` |
| **Repositories** in `packages/database/` | vitest + test DB | `PrecedentFeedbackRepository`, `MatterPrecedentsRepository` (insert, upsert, list by matter) |
| **Hooks** in `apps/web/src/lib/hooks/precedent-hooks.ts` | vitest + MSW | Mutation success/error paths |
| **Components** in `apps/web/src/components/precedent/` | vitest + RTL | Render all 5 states; missing-metadata badge; empty-result copy |
| **E2E** in `apps/web/src/test/e2e/ictihat-tab.test.tsx` | vitest + MSW | Search → analysis run → compare cards → attach → memo generation |

**Target: ≥ 30 new tests** (matches the project's existing 68-test web baseline).

### Test fixtures

Reuse the existing `legal-sources` fixtures for `Yargıtay` (decisions, chambers, dates). Add a small set of "known good" + "forbidden" narratives for `validateNarrative()` tests.

---

## 11. Rollout / Sequencing

The implementation will be sliced into **5 phases** (mirroring the project pattern of small, atomic PRs):

1. **Phase A — Data layer:** Drizzle migration, `PrecedentFeedback` + `MatterPrecedents` schemas, repositories, repo tests.
2. **Phase B — Pure RAG helpers:** `groupPrecedents`, `compareToMatter`, `validateNarrative` + their unit tests.
3. **Phase C — Workflows:** `precedent-analysis` + `research-memo` + `defineTool` additions + workflow tests.
4. **Phase D — API routes:** `routes/precedents.ts` (6 endpoints) + `container.ts`
   wiring + `requirePermission('precedents:write')` + integration tests.
5. **Phase E — Web UI:** new tab page, 7 components, 5 hooks, MSW handlers, E2E test, `matter-nav.tsx` link, docs.

Each phase ends with: typecheck, lint, all tests, build, and a commit. Phases A–D are backend; phase E is web. A reviewer agent runs after each phase.

---

## 12. Decisions

| Decision | Reason | Alternatives |
|---|---|---|
| Yargıtay only | User choice. Yargıtay is the dominant precedent source; other courts have separate workflows (administrative, constitutional). | All courts; Yargıtay+Danıştay+AYM |
| New top-level İçtihat tab | User choice. Keeps precedent work as a distinct phase. | Embed in retrieval tab; combine into Araştırma tab |
| `precedent_feedback` table | User choice. Queryable per matter and per user. | Audit log only; JSONB on matters |
| `matter_precedents` table | User choice. Supports notes, multi-lawyer, easy detach. | `matters.precedents[]` array; share with feedback |
| Template + LLM memo with section citations | User choice. Mirrors existing petition-draft pattern. | Free-form LLM markdown; template without inline citations |
| New agent workflow (not service) | User choice. Symmetric with existing intake/retrieval runs; auditable; SSE-streamable. | Pure service; hybrid service + one LLM step |
| Deterministic compare + LLM narrative | User choice. Best fit for "do not overstate" rule. Testable. | Pure LLM; hybrid deterministic + LLM re-rank |
| Defense-in-depth: prompt + output validator | Both layers are independently testable. Validator catches LLM regression. | Prompt only; validator only |

---

## 13. Open Questions (None for v1)

All scope-affecting questions were resolved during brainstorming (see §2 Non-Goals for the deferred list).
