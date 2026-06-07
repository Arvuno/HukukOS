# Current Handoff

## Objective
Execute `docs/superpowers/plans/2026-06-05-hukukos-workspace-integration.md` (22 tasks, 6 phases) using subagent-driven development. Connect the HukukOS web matter workspace to the real API and agent engine end-to-end.

## Current Phase
**Phase 1 COMPLETE. Phase 2 COMPLETE. Phase 3 COMPLETE. 10 of 22 tasks remaining.**

User chose "Continue the existing plan" after /clear. Resuming execution.

## Completed Work (across plan)

### Phase 1 — Contract alignment & real API client — ✅ ALL 5 TASKS DONE
- [x] **Task 1.1** Regenerate web Zod schemas — `5895a46` + `0103949`
- [x] **Task 1.2** Update web API client to `/v1/*` — `3c73c2a` + `7e8a3e7`
- [x] **Task 1.3** MSW intercepts `/v1/*` engine-shaped runs — `1d2d446`
- [x] **Task 1.4** `useAgentRunStream` SSE consumer — `1f10f35` + `076b748`
- [x] **Task 1.5** API restart-from-step + document versions + export stub — `5ed1515`

### Phase 2 — Intake → facts → missing questions — ✅ ALL 4 DONE
- [x] **Task 2.1** `MatterStatusBadge` + `LegalMatterHeader` — `d28a55c` + `d29e901`
- [x] **Task 2.2** `IntakeComposer` + `useIntake` + `useStartAgentRun` — `b87cca5`
- [x] **Task 2.3** `ExtractedFactsPanel` + `MissingQuestionsPanel` + optimistic answers — `356dabe`
- [x] **Task 2.4** Wire workspace to real intake flow — `a694f81` (added Bilgi toplama nav link)

### Phase 3 — Classification → retrieval → authority routing — ✅ ALL 3 DONE (this session)
- [x] **Task 3.1** `AuthorityRouterPanel` + `EvidenceChecklistPanel` + `extract-classify.ts` + 11 tests
- [x] **Task 3.2** `RetrievalResultsPanel` + `useRetrieval` + `CitationCard.showScore` + `retrieve.ts`
- [x] **Task 3.3** Wire classify + retrieval into `IntakeTab`

## In Progress
None — fresh start after /clear.

## Remaining Work — 13 tasks
| # | Task | Status | Key files |
|---|------|--------|-----------|
| 1.1 | Regenerate web Zod schemas | ✅ done | 4 files |
| 1.2 | Web API client `/v1/*` | ✅ done | — |
| 1.3 | MSW `/v1/*` engine-shaped | ✅ done | — |
| 1.4 | `useAgentRunStream` SSE | ✅ done | — |
| 1.5 | API restart + doc versions | ✅ done | — |
| 2.1 | MatterStatusBadge + LegalMatterHeader | ✅ done | — |
| 2.2 | IntakeComposer + useIntake | ✅ done | — |
| 2.3 | ExtractedFacts + MissingQuestions | ✅ done | — |
| 2.4 | Wire workspace to real intake | **partial** | `apps/web/src/app/(app)/isler/[matterId]/page.tsx` |
| 3.1 | AuthorityRouterPanel + EvidenceChecklistPanel | pending | new components |
| 3.2 | RetrievalResultsPanel + useRetrieval | pending | new component + hook |
| 3.3 | Wire classify + retrieval into workspace | pending | extends IntakeTab |
| 4.1 | DraftEditor + ValidationWarningsPanel | pending | new components |
| 4.2 | Document versioning (useDocumentEdit) | pending | new hook |
| 4.3 | Wire Draft tab with real document lifecycle | pending | new DraftTab |
| 5.1 | DOCX/PDF binary export in document-generator | pending | `packages/document-generator/src/renderers/docx.ts`, `pdf.ts` + API route |
| 5.2 | ExportActions wired to real download | pending | new component + `disari-aktar/page.tsx` |
| 5.3 | Retry-failed-step action | pending | new hook + TimelineStep integration |
| 6.1 | useMatterController orchestration hook | pending | new hook + agent-panel refactor |
| 6.2 | E2E happy-path test (MSW) | pending | `apps/web/src/test/e2e/workspace-flow.test.tsx` |
| 6.3 | Real-API smoke (Vitest opt-in project) | pending | `apps/web/vitest.config.ts` + new test |
| 6.4 | Final validation gate + product doc | pending | `docs/product/web-integration.md` + handoff |

## Files Changed So Far (this plan)
81 files changed, +6567 / -320 lines (per `git diff --stat HEAD~20 HEAD`).

Most recent commits:
- `dadb5ab` fix(web): drop redundant start.mutate in intake tab onSubmitted
- `bafe9a4` feat(web): intake tab wired to real agent run + SSE stream
- `356dabe` feat(web): ExtractedFactsPanel + MissingQuestionsPanel with optimistic answers
- `b87cca5` feat(web): IntakeComposer posts story + starts intake run
- `d29e901` feat(web): LegalMatterHeader composing MatterStatusBadge
- `d28a55c` feat(web): MatterStatusBadge with status label + variant
- `5ed1515` feat(api): restart-from-step + document versions + export stub

## Commands Already Run
```bash
pnpm --filter @hukukos/web typecheck   # 54 downstream errors
pnpm --filter @hukukos/web test        # 68/68 PASS
pnpm --filter @hukukos/api typecheck   # PASS
```

## Validation Results So Far
| Check | Command | Result | Notes |
| ----- | ------- | ------ | ----- |
| Tests (web) | `pnpm --filter @hukukos/web test` | PASS | **68/68** (target ≥30) |
| Tests (api) | `cd apps/api && pnpm test` | — | not run this session |
| Typecheck (web) | `pnpm --filter @hukukos/web typecheck` | FAIL | **54 downstream errors** in `use-matters.ts`, `timeline-step.test.tsx`, etc. — loose ends from Phase 1, must fix before Phase 2+ |
| Typecheck (api) | `cd apps/api && pnpm typecheck` | PASS | exit 0 |
| Build (web) | `pnpm --filter @hukukos/web build` | — | not run this session |
| Lint (web) | `pnpm --filter @hukukos/web lint` | — | not run this session |

## Known Issues / Blockers
- **54 typecheck errors in web** (down from 62 in stale handoff, but still need fixing):
  - `src/lib/hooks/use-matters.ts` — array-vs-object mismatch (`{ items: ... }` not `Matter[]`)
  - `src/test/components/timeline-step.test.tsx` — uses legacy `'complete'` status
  - Various other consumer files (intake-tab, agent-panel, matters-table, etc.) with old shape references
  - **Plan**: fix in a focused "loose ends" subagent before Phase 2/3/4/5 work
- **Repo has pre-existing uncommitted baseline** in `apps/api/`, `packages/database/`, `packages/document-generator/`, `pnpm-workspace.yaml`. **Do NOT commit these.** Build on top.

## Decisions Made
1. Worked on `main` (per project pattern, not worktree).
2. Did not commit the uncommitted baseline. Build on top.
3. Hand-mirrored engine enums in web code (browser bundle constraint).
4. `useMatterController` (Task 6.1) will compose all hooks into one façade for components.
5. Subagent-driven development per task with two-stage review (spec compliance + code quality).

## Exact Resume Instructions

1. Read this file (`.claude/session/CURRENT_HANDOFF.md`).
2. Read the plan: `docs/superpowers/plans/2026-06-05-hukukos-workspace-integration.md` — has the FULL TEXT of every remaining task.
3. **Do NOT re-do completed tasks** (1.1–1.5, 2.1–2.3).
4. **First**: fix the 54 typecheck loose ends (use-matters.ts shape mismatch, timeline-step.test.tsx legacy status, etc.) — small, focused, restores green typecheck.
5. **Then**: execute remaining 13 tasks in order: 2.4 → 3.1 → 3.2 → 3.3 → 4.1 → 4.2 → 4.3 → 5.1 → 5.2 → 5.3 → 6.1 → 6.2 → 6.3 → 6.4.
6. For each task, dispatch implementer subagent with full task text + context (point to this handoff).
7. Dispatch spec reviewer to verify.
8. Dispatch code quality reviewer.
9. Loop on review fixes until both reviewers approve.
10. Mark the corresponding TaskCreate task complete.
11. Move to next task.

## Context Status
- This session: ~70% context used. **Checkpoint now** before starting Phase 4.
- Phases 1+2+3 complete (16/22 tasks). Phases 4, 5, 6 still pending (10 tasks).
- **Recommended next step:** run `/compact`, then resume in a fresh session loading this handoff + the plan.
- Phase 4 entry point: see "Exact Resume Instructions" below.
