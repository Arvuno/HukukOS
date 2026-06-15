# Agent Engine Status

## What is implemented

- The agent engine is a substantial package, not a placeholder. It contains run models, events, tools, workflow definitions, an execution engine, bundled workflows, and a test suite.
- Bundled workflows include intake, classify, evidence checklist, retrieval, petition draft, validation, lawyer review, export, citizen story, precedent analysis, and research memo.
- Persona gating exists and is tested.
- The engine supports deterministic tool steps and structured LLM steps.

## What is partially implemented

- The default API runtime uses a `StubLlmProvider` unless future provider wiring is completed.
- The default run store is `InMemoryAgentRunStore`, so agent runs are not durable across process restarts.
- The workflow layer is stronger than the production execution environment around it.

## What is missing

- A production LLM provider integration path in the API container.
- Persistent agent run storage and replay/audit support.
- Real artifact generation in the export workflow when invoked through the API surface.

## Risks

- Product demos can look convincing with stubbed LLM behavior and in-memory runs, but real-user reliability, resumability, and traceability remain insufficient.
- Without durable run persistence, observability is incomplete for long-running or audited legal workflows.

## Recommended next actions

- Implement OpenAI/Anthropic provider wiring with explicit environment gating.
- Back `AgentRunStore` with the database.
- Add end-to-end tests that traverse API -> engine -> persistence -> export artifact.

## Files inspected

- `packages/agent-engine/src/index.ts`
- `packages/agent-engine/src/engine.ts`
- `packages/agent-engine/src/run.ts`
- `packages/agent-engine/src/events.ts`
- `packages/agent-engine/src/tool.ts`
- `packages/agent-engine/src/workflow.ts`
- `packages/agent-engine/src/workflows/index.ts`
- `packages/agent-engine/src/workflows/intake.ts`
- `packages/agent-engine/src/workflows/evidence-checklist.ts`
- `packages/agent-engine/src/workflows/retrieval.ts`
- `packages/agent-engine/src/workflows/petition-draft.ts`
- `packages/agent-engine/src/workflows/validation.ts`
- `packages/agent-engine/src/workflows/lawyer-review.ts`
- `packages/agent-engine/src/workflows/export.ts`
- `packages/agent-engine/src/workflows/tools.ts`
- `apps/api/src/container.ts`

## Commands run

- `pnpm test`
- `find packages/agent-engine/src -maxdepth 2 -type f | sort`
- `sed -n '1,260p' packages/agent-engine/src/index.ts`

## Evidence

- `packages/agent-engine/src/index.ts` exports a broad public runtime surface and bundled workflows.
- The full `pnpm test` run reported `packages/agent-engine`: `19 passed, 1 skipped`.
- `apps/api/src/container.ts` uses `StubLlmProvider` for `openai` and `anthropic` with warnings that they are not yet wired.
- `apps/api/src/container.ts` initializes `InMemoryAgentRunStore`.

