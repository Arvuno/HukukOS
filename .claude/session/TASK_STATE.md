# Task State

## Task List (from plan: docs/superpowers/plans/2026-06-05-hukukos-workspace-integration.md)

### Phase 1 — Contract alignment & real API client — ✅ DONE
- [x] **Task 1.1** Regenerate web Zod schemas
- [x] **Task 1.2** Update web API client to `/v1/*`
- [x] **Task 1.3** MSW `/v1/*` engine-shaped runs
- [x] **Task 1.4** `useAgentRunStream` SSE consumer
- [x] **Task 1.5** API restart-from-step + document versions + export stub

### Phase 2 — Intake → facts → missing questions — 3/4 DONE
- [x] **Task 2.1** `MatterStatusBadge` + `LegalMatterHeader`
- [x] **Task 2.2** `IntakeComposer` + `useIntake` + `useStartAgentRun`
- [x] **Task 2.3** `ExtractedFactsPanel` + `MissingQuestionsPanel`
- [ ] **Task 2.4** Wire workspace to real intake flow — partial, needs finalization

### Phase 3 — Classification → retrieval → authority routing — 0/3
- [ ] **Task 3.1** `AuthorityRouterPanel` + `EvidenceChecklistPanel`
- [ ] **Task 3.2** `RetrievalResultsPanel` + `useRetrieval`
- [ ] **Task 3.3** Wire classify + retrieval into workspace

### Phase 4 — Draft → validation → document versioning — 0/3
- [ ] **Task 4.1** `DraftEditor` + `ValidationWarningsPanel`
- [ ] **Task 4.2** Document versioning (useDocumentEdit)
- [ ] **Task 4.3** Wire Draft tab with real document lifecycle

### Phase 5 — Export pipeline (DOCX/PDF) & retry — 0/3
- [ ] **Task 5.1** DOCX/PDF binary export
- [ ] **Task 5.2** `ExportActions` wired to real download
- [ ] **Task 5.3** Retry-failed-step action

### Phase 6 — Workspace orchestration, integration tests, validation gate — 0/4
- [ ] **Task 6.1** `useMatterController` orchestration hook
- [ ] **Task 6.2** E2E happy-path test (MSW)
- [ ] **Task 6.3** Real-API smoke (Vitest opt-in project)
- [ ] **Task 6.4** Final validation gate + product doc

## Do Not Forget
- Repo has uncommitted baseline in `apps/api/`, `packages/database/`, `packages/document-generator/`, `pnpm-workspace.yaml`. **Do NOT commit these.** Build on top.
- All new commits must scope to the files in the task spec only.
- Web client paths: `/v1/*`. MSW intercepts the same paths. Schemas mirror the engine (do not import from `@hukukos/agent-engine` in web code).
- 54 typecheck errors in `apps/web/` are loose ends (down from 62). **Fix as the first step** before continuing Phase 2+ work.
- TDD: write failing test first, run, implement, run, commit. Every component has a test step in the plan.
- Mode-aware: citizen vs lawyer UI. Use `useMode` from `@/lib/mode`.
- Animations: subtle, professional legal tone. Don't overdo.
- `useMatterController` is the façade for components; compose all hooks through it.

## Deferred But Required Before Final Verdict
- [ ] **Task 6.4** final integration: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` all green; ≥ 30 tests (already at 68); `docs/product/web-integration.md` written.
- [ ] All 14 components from the user's spec list are present and tested.
- [ ] Real-API walkthrough: matter create → intake → answers → classify → retrieval → draft → edit → DOCX export.
- [ ] `docs/product/web-integration.md` covers architecture, end-to-end flow, component inventory, state machine, failure modes, mode-aware behaviour, testing strategy, and what's deferred.

## Context Management
- Fresh session after `/clear`.
- Each subagent gets the full task text + relevant context — do not make them re-read the plan file.
- If a task seems too large for one subagent, break it into smaller pieces.
- Checkpoint at 70-85%, emergency at 95%+.
