# HukukOS — Agent Engine Architecture

> Status: **v0.1.0 — initial implementation.** This document describes the
> shape of the package, the contract between layers, and the design
> constraints that the implementation must continue to honour.

## 1. Purpose and Scope

The agent engine (`packages/agent-engine`) is the heart of the platform.
It is the deterministic glue between:

- the **LLM provider** (Anthropic, OpenAI, local),
- the **RAG pipeline** (`packages/rag`),
- the **legal DSL** (`packages/legal-dsl`),
- the **UI event stream** (apps/web, apps/api, MCP),
- and the **document generator / templates** (`packages/document-generator`,
  `packages/templates`).

The engine exposes one high-level operation: **run a workflow on a matter
under a persona**. Everything else — which workflows exist, which steps
they contain, which tools they call, how the LLM is invoked — is data, not
code, and can be changed without recompiling the engine.

## 2. Design Principles

1. **Never jump from user story to final petition.** Every run is a
   sequence of typed, recorded steps. The engine never collapses a
   workflow into a single LLM call.
2. **Classify, ask, retrieve, draft, validate, explain.** The bundled
   workflows model this loop explicitly. Missing-information questions,
   retrieval candidates, draft sections, and validation warnings are
   all first-class outputs that the UI can render.
3. **Auditable step history.** Every step writes an `AgentStep` to the
   `AgentRun`. Steps are append-only; the original record is never
   mutated.
4. **Persona-scoped authority.** Workflows declare which personas are
   allowed to run them. `lawyer_co_pilot` can drive every workflow;
   `citizen_assistant` is gated out of the lawyer-only review workflow.
5. **Lawyers have more control than citizens.** The `lawyer-review`
   workflow is restricted to `lawyer_co_pilot`. Validation warnings
   are surfaced to lawyers but blocked from auto-ship. Citizens see a
   simplified, friendlier set of artefacts.
6. **All important steps are exposed to the UI.** Every step publishes
   `step:started`, `step:progress`, and `step:completed` events.
   Subscribers can render progress, intermediate results, and partial
   output.
7. **Provider-agnostic LLM.** Real implementations (Anthropic, OpenAI)
   sit behind a narrow `LlmProvider` interface. Tests use
   `StubLlmProvider`, which needs no API keys.

## 3. Layering

```
┌──────────────────────────────────────────────────────────────────┐
│ UI / API / MCP                                                   │
│   subscribes to AgentEngine events; renders steps, warnings.     │
├──────────────────────────────────────────────────────────────────┤
│ AgentEngine (this package)                                      │
│   - WorkflowRegistry, ToolRegistry                               │
│   - LlmProvider abstraction (chat / structured / stream)         │
│   - AgentRun + AgentStep persistence                            │
│   - Retry, timeout, event emission                              │
├──────────────────────────────────────────────────────────────────┤
│ Bundled workflows and tools                                     │
│   intake, classify, evidence-checklist, retrieval,              │
│   petition-draft, validate, lawyer-review, export,              │
│   citizen-story (composite E2E)                                 │
│   tools: detect-missing-fields, suggest-authorities,            │
│          pick-template, rag-retrieve, export-document           │
├──────────────────────────────────────────────────────────────────┤
│ External packages                                                │
│   @hukukos/rag           retrieval (HybridRetriever)            │
│   @hukukos/legal-dsl     matter / fact / claim / petition …      │
│   @hukukos/legal-sources adapter registry                       │
│   @hukukos/templates     petition template registry             │
│   @hukukos/observability logger, metrics                        │
│   @hukukos/core          Result, errors, branded IDs            │
└──────────────────────────────────────────────────────────────────┘
```

The engine is the only place that knows about the LLM, the RAG pipeline,
and the document templates at the same time. Lower layers expose narrow
APIs and do not depend on the engine.

## 4. The Run Model

A single `AgentRun` represents one execution. The model is:

```ts
interface AgentRun {
  id: string;                  // run_xxxx
  matterId: MatterId;          // which matter is being worked on
  persona: Persona;            // who/what is steering the run
  workflow: string;            // registered workflow id
  status: RunStatus;           // pending | running | succeeded | failed | …
  steps: AgentStep[];          // append-only ordered list
  inputSnapshot: { capturedAt; value };   // captured at start
  outputSnapshot?: { capturedAt; value }; // captured on success
  warnings: string[];
  errors: string[];
  confidence: number;          // 0..1
  createdAt; updatedAt; startedAt; finishedAt;
  childRunIds: string[];       // trace links to sub-runs
  metadata: Record<string, unknown>;
}
```

Each `AgentStep` records:

- `id`, `index`, `kind` (`intake` | `classify` | `retrieve` | `draft` | `validate` | `review` | `export` | `clarify` | …),
- `label` (human-readable, used by the UI),
- `status` (`running` | `succeeded` | `failed` | `awaiting_user` | `awaiting_lawyer` | `skipped`),
- `startedAt` / `finishedAt` / `durationMs`,
- `input` and `output` (free-form, validated by the workflow definition),
- `warnings`, `error`, `confidence` (optional),
- `tags` (e.g. `ui:progress`, `audience:lawyer`, `phase:draft`).

The engine is storage-agnostic. `InMemoryAgentRunStore` ships in this
package for tests; production wires a Postgres-backed implementation.

### Step Kinds

| Kind              | What it does                                              |
|-------------------|-----------------------------------------------------------|
| `intake`          | Convert raw user story into structured DSL fields.        |
| `classify`        | Classify domain, issues, workflow type, authorities.      |
| `evidence_check`  | Produce a prioritised evidence checklist.                 |
| `retrieve`        | Call the RAG pipeline for statute/precedent candidates.   |
| `draft`           | Produce petition sections from a template + sources.     |
| `validate`        | Sanity-check the draft (unsupported claims, etc.).        |
| `review`          | Lawyer review (notes only; never replaces judgment).      |
| `export`          | Materialise the draft into a document record.            |
| `clarify`         | Ask the user for missing information.                    |
| `tool`            | Generic tool invocation.                                 |
| `wait`            | Explicit wait (e.g. human-in-the-loop).                  |
| `subagent`        | A step that dispatches a child `AgentRun`.               |

## 5. Personas

Personas govern two things: **who can run what**, and **how the engine
talks about the work**.

| Persona              | Allowed workflows                                  | Notes                                     |
|----------------------|----------------------------------------------------|-------------------------------------------|
| `citizen_assistant`  | intake, classify, evidence-checklist, retrieval,   | Default. Friendly tone, missing-question   |
|                      | petition-draft, validate, export, citizen-story    | surfaces.                                  |
| `lawyer_co_pilot`    | (all of the above) **plus** `lawyer-review`        | Sees everything; can drive review.        |
| `legal_researcher`   | intake, classify, retrieval                        | Specialist in source gathering.           |
| `petition_drafter`   | intake, classify, retrieval, petition-draft,      | Specialist in section generation.         |
|                      | validate, export                                   |                                           |
| `source_validator`   | retrieval, validate, classify                      | Specialist in citation grounding.         |
| `precedent_analyst`  | retrieval, classify, validate                      | Specialist in case-law reasoning.         |

The persona field is also surfaced in events and stored on the run, so
the UI can render context-appropriate copy.

## 6. The Eight Bundled Workflows

The engine ships with eight single-purpose workflows and one composite
E2E workflow. Each is a `WorkflowDefinition` — a data structure, not a
class — so they can be inspected, registered, and versioned like any
other resource.

### 6.1 `intake` — IntakeAgent

Converts a raw user story into structured DSL fields.

1. `extract` (LLM, structured) — facts, parties, evidence, desired
   outcome. Output validated by `IntakeExtractionSchema`.
2. `missing` (tool: `detect-missing-fields`) — rule-based missing-info
   report.
3. `finalize` — stores the extraction.

Personas: `citizen_assistant`, `lawyer_co_pilot`, `legal_researcher`.

### 6.2 `classify` — IssueClassifierAgent

Classifies the matter's domain and workflow type, and suggests
candidate authorities.

1. `classify` (LLM, structured) — `IssueClassificationSchema`.
2. `route` (tool: `suggest-authorities`) — `AuthoritySuggestionsSchema`.
3. `finalize`.

Personas: `citizen_assistant`, `lawyer_co_pilot`, `legal_researcher`.

### 6.3 `evidence-checklist` — EvidenceChecklistAgent

Produces a prioritised evidence checklist.

1. `plan` (LLM, structured) — `EvidenceChecklistSchema`.
2. `finalize`.

Personas: `citizen_assistant`, `lawyer_co_pilot`.

### 6.4 `retrieval` — RetrievalAgent

Calls the RAG pipeline to gather legislation and precedent candidates.

1. `statutes` (tool: `rag-retrieve` with `kinds: ['statute']`).
2. `precedents` (tool: `rag-retrieve` with `kinds: ['precedent']`).
3. `finalize`.

Personas: `legal_researcher`, `lawyer_co_pilot`, `precedent_analyst`,
`source_validator`.

### 6.5 `petition-draft` — PetitionDraftAgent

Produces structured petition sections using a template, with citations
attached where the retrieved corpus supports them.

1. `skeleton` (tool: `pick-template`).
2. `ground` (LLM, structured) — `PetitionDraftSchema`; surfaces
   `unsupportedClaims` so the validator can act on them.
3. `finalize`.

Personas: `petition_drafter`, `lawyer_co_pilot`.

### 6.6 `validate` — LegalValidationAgent

Sanity-checks the draft.

1. `check` (LLM, structured) — `ValidationReportSchema` covering
   unsupported claims, missing facts, conflicting authority, and risky
   wording. Sets `isSafeToShip` accordingly.
2. `finalize`.

Personas: `source_validator`, `lawyer_co_pilot`, `precedent_analyst`,
`petition_drafter`.

### 6.7 `export` — ExportAgent

Materialises the draft into an output record.

1. `materialise` (tool: `export-document`).
2. `finalize`.

Personas: `petition_drafter`, `lawyer_co_pilot`.

### 6.8 `lawyer-review` — LawyerReviewAgent

Produces review notes for the lawyer. **Does not replace lawyer
judgment**; never sets `isSafeToShip`. Restricted to `lawyer_co_pilot`.

1. `summarise` (LLM, structured) — `LawyerReviewNotesSchema`.
2. `finalize`.

Personas: `lawyer_co_pilot`.

### 6.9 `citizen-story` — Composite E2E workflow

Runs the full chain in a single `AgentRun`:

```
intake → missing → classify → route → evidence →
statutes → precedents → skeleton → ground → validate → finalize
```

Personas: `citizen_assistant`, `lawyer_co_pilot`. This is the canonical
end-to-end test target.

## 7. The LLM Provider Interface

```ts
interface LlmProvider {
  readonly id: string;
  readonly defaultModel: string;

  chat(messages, opts?): Promise<ChatResult>;
  completeText(prompt, opts?): Promise<ChatResult>;
  streamText(prompt, opts?): AsyncIterable<StreamChunk>;
  completeStructured<T>(req: StructuredRequest): Promise<StructuredResult<T>>;
  validateJsonAgainstSchema(input, schema):
    | { ok: true; value: unknown }
    | { ok: false; error: string };
}
```

The engine uses:

- `completeStructured` for steps that need typed output (`intake.extract`,
  `classify.classify`, `validate.check`, …).
- `chat` for free-form text and prompt-cache-friendly multi-turn.
- `streamText` for long drafts where the UI wants a token-by-token
  preview (currently used in `step:progress` events with a `delta`).
- `validateJsonAgainstSchema` as a defensive check after streamed output
  or when callers supply partial JSON.

`StubLlmProvider` is a deterministic, queue-based implementation for
tests and offline development. It needs no API keys. Real providers
should implement the same interface; a future `AnthropicLlmProvider`
and `OpenAiLlmProvider` will follow.

## 8. Tools

Tools are the deterministic counterpart to LLM calls. A tool:

- has a stable name (kebab-case),
- declares a Zod `inputSchema` and `outputSchema`,
- declares a `risk` tier (`safe` | `read` | `write` | `external`),
- is registered in a `ToolRegistry`.

The engine invokes tools from `invoke: 'tool'` workflow steps, passing
a `ToolContext` (run id, matter id, persona, progress emitter, warn).

The bundled tools are:

| Tool                     | Risk   | Purpose                                          |
|--------------------------|--------|--------------------------------------------------|
| `detect-missing-fields`  | safe   | Inspect an `IntakeExtraction` and list gaps.     |
| `suggest-authorities`    | safe   | Map a domain to candidate authorities.           |
| `pick-template`          | safe   | Pick a built-in template for a domain.           |
| `rag-retrieve`           | read   | Stub RAG retrieval; replaced by `HybridRetriever`|
|                          |        | in production wiring.                            |
| `export-document`        | write  | Materialise a draft into a document record.      |

Tools are pure: they can be unit-tested in isolation and stubbed at
the registry level. Production swaps `rag-retrieve` for a wrapper around
`HybridRetriever`; the engine itself does not change.

## 9. Event Stream

`AgentEventEmitter` is a synchronous fan-out emitter that supports two
consumption styles:

- `engine.subscribe(handler)` — returns an unsubscribe function. Used
  by the UI to render progress, intermediate results, and warnings.
- `engine.events()` — returns an `AsyncIterable` that yields events
  until the run is finished. Used by streaming endpoints and tests.

Event types:

| Type             | Emitted when                                         |
|------------------|------------------------------------------------------|
| `run:created`    | A new `AgentRun` is initialised.                     |
| `run:status`     | The run transitions to a new `RunStatus`.            |
| `step:started`   | A step begins executing.                             |
| `step:progress`  | A step reports progress (with optional `percent`).   |
| `step:completed` | A step finishes successfully.                        |
| `step:failed`    | A step fails terminally.                             |
| `warning`        | A non-fatal warning is recorded on the run.          |
| `error`          | A fatal error is recorded on the run.                |
| `token`          | A streamed LLM token delta.                          |
| `run:finished`   | The run is in a terminal state.                      |

The emitter never blocks the engine: a slow subscriber cannot stall a
step. Subscriber errors are logged and swallowed so a misbehaving UI
component cannot break the agent.

## 10. Retry and Failure Handling

- **Per-step retries** — A `WorkflowStepDefinition` may set `retries` to
  ask the engine to retry on failure. The default is 1 (no retry).
- **Global run timeout** — `AgentEngineOptions.runTimeoutMs` caps the
  total run duration; exceeded runs fail with a `Run timeout exceeded`
  error.
- **Step-local errors** — Recorded on the step's `error` field. The
  step is marked `failed`; the run is marked `failed`; the partial
  output is preserved.
- **Tool errors** — A tool throwing causes the step to fail. The error
  message is recorded verbatim; secrets must never be exposed in the
  error.
- **LLM errors** — A `completeStructured` failure throws and is caught
  by the retry logic. After retries, the step fails and the run is
  marked `failed`.

## 11. Determinism and Tests

The engine is deterministic for a given input and a given registered
tool implementation. Where the LLM is called, the output may vary; that
is captured as step output, not as control flow.

The `e2e.test.ts` test exercises the full citizen-story chain with
`StubLlmProvider` and the bundled tool registry. It asserts:

- All steps complete successfully.
- Missing-question questions are produced when intake is rich enough to
  hide gaps, and an empty list when intake is rich.
- Retrieval steps produce statute/precedent candidates.
- Validation produces at least one warning and sets `isSafeToShip: false`.
- The event stream is ordered correctly and ends with `run:finished`.
- The run is persisted in the store with the right `status`.
- The persona gate refuses to run a workflow the persona cannot drive.

## 12. Public API

```ts
import {
  // Engine
  AgentEngine,
  type RunRequest,

  // Run model
  type AgentRun, type AgentStep, type Persona, type RunStatus,
  InMemoryAgentRunStore, createAgentRun,

  // Workflows
  createBundledWorkflowRegistry, createBuiltInToolRegistry,
  CitizenStoryWorkflow, BUNDLED_WORKFLOWS,
  // … all 8 single-purpose workflows

  // Schemas (for LLM prompt construction)
  IntakeExtractionSchema, IssueClassificationSchema, EvidenceChecklistSchema,
  PetitionDraftSchema, ValidationReportSchema, LawyerReviewNotesSchema,
  ExportRecordSchema, RetrievalCandidatesSchema, MissingFieldsReportSchema,

  // Events
  AgentEventEmitter, type AgentEngineEvent,

  // Provider
  StubLlmProvider, type LlmProvider,

  // Tools
  ToolRegistry, defineTool, type Tool,
} from '@hukukos/agent-engine';
```

## 13. Operational Notes

- **State machine.** A run transitions `pending → running → {succeeded,
  failed, cancelled}`. `awaiting_user` and `awaiting_lawyer` are
  in-flight states used when a workflow pauses for human input. They
  are not terminal; the engine can resume.
- **Idempotence.** A workflow may be re-run with the same `runId` to
  re-derive the output from the same input. Production should
  reconcile the persisted steps rather than append duplicates.
- **Concurrent runs.** The engine has no per-run lock; a single matter
  can be processed by multiple `AgentRun`s concurrently. The matter
  itself is the source of truth; runs are projections of the matter's
  current state.
- **Cancellation.** Not in the v0.1.0 surface. Will be added via a
  `cancel(runId)` method on the engine, with `cancelled` becoming a
  terminal status that the engine reaches when the run is interrupted.

## 14. What This Document Does Not Cover

- The RAG pipeline itself — see `docs/architecture/rag.md`.
- The legal DSL types — see `docs/architecture/legal-dsl.md`.
- The legal source connectors — see `docs/architecture/legal-source-connectors.md`.
- The MCP server surface — see `packages/mcp-server/README.md` (TBD).
- Production deployment — see `docs/runbooks/` (TBD).

For changes that affect the engine's contract with other packages,
update this document in the same PR.
