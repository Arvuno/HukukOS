# Validation State

## Per-task validation (every task, before commit)

```bash
pnpm --filter @hukukos/web test 2>&1 | tail -10      # all tests pass
pnpm --filter @hukukos/web typecheck 2>&1 | tail -5  # 0 new errors in files I touched
```

## Pre-Plan (baseline, before 2026-06-05 plan)
- 20 tests
- Web: MSW + components + 2-col layout

## After Phase 1 + Phase 2 (partial)

| Check | Command | Result | Notes |
| ----- | ------- | ------ | ----- |
| Tests (web) | `pnpm --filter @hukukos/web test` | PASS | **68/68** |
| Typecheck (web) | `pnpm --filter @hukukos/web typecheck` | FAIL | **54 downstream errors** (loose ends from Phase 1) |
| Typecheck (api) | `cd apps/api && pnpm typecheck` | PASS | exit 0 |
| Tests (api) | `cd apps/api && pnpm test` | — | not run this session |
| Build (web) | `pnpm --filter @hukukos/web build` | — | not run this session |
| Lint (web) | `pnpm --filter @hukukos/web lint` | — | not run this session |

### Phase 1 Validation (all 5 tasks)
- [x] Task 1.1 — Tests PASS (11/11 schemas), code reviews PASSED, commits `5895a46` + `0103949`
- [x] Task 1.2 — `3c73c2a` + `7e8a3e7` committed
- [x] Task 1.3 — `1d2d446` committed
- [x] Task 1.4 — `1f10f35` + `076b748` committed, `use-agent-run-stream.test.tsx` 2/2 PASS
- [x] Task 1.5 — `5ed1515` committed

### Phase 2 Validation (3 of 4 tasks)
- [x] Task 2.1 — `d28a55c` + `d29e901` committed, `matter-status-badge.test.tsx` 5/5 + `legal-matter-header.test.tsx` 2/2
- [x] Task 2.2 — `b87cca5` committed, `intake-composer.test.tsx` + `use-intake.test.tsx` + `use-start-agent-run.test.tsx` PASS
- [x] Task 2.3 — `356dabe` committed, `extracted-facts-panel.test.tsx` + `missing-questions-panel.test.tsx` + `use-answer-missing.test.tsx` PASS
- [ ] Task 2.4 — partial, needs finalization

## Loose-Ends Typecheck (must fix first)
**54 errors** in:
- `src/lib/hooks/use-matters.ts` — array-vs-object mismatch
- `src/test/components/timeline-step.test.tsx` — uses legacy `'complete'`
- (full list needs `pnpm typecheck 2>&1 | grep "error TS"` extraction)

## Final Validation Gate (Phase 6 close — Task 6.4)

```bash
pnpm install
pnpm --filter @hukukos/web typecheck          # exit 0
pnpm --filter @hukukos/web lint                # exit 0
pnpm --filter @hukukos/web test                # ≥ 30 tests pass (currently 68)
pnpm --filter @hukukos/web build               # succeeds
```

## Dev-server walk (Task 6.4)

```bash
pnpm --filter @hukukos/web dev &
sleep 5
for r in / /giris /pano /isler /isler/yeni; do
  curl -sI "http://localhost:3000$r" | head -1
done
```

All return 200.

## Real-API walkthrough (Task 6.4)

With API running on `:8132` and `NEXT_PUBLIC_USE_MOCKS=false`:
1. Open `/isler/yeni` → create a matter.
2. Open the matter → submit a story in the IntakeComposer.
3. Watch the agent timeline populate via SSE.
4. Answer missing questions.
5. Watch the full e2e chain run (intake → classify → retrieval → draft → validate).
6. Open the Draft tab → edit the document → verify a new version is created.
7. Open Export → download a DOCX → open it in Word/LibreOffice.

## Test target progression

- **Pre-plan:** 20 tests
- **After Phase 1 + 2 (partial):** **68 tests** (already past target)
- **Post-plan target:** ≥ 30 tests (exceeded)
- **Stretch:** 35-40 tests by end of plan
