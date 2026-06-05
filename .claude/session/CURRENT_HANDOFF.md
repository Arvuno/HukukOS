# Current Handoff

## Objective
Build the HukukOS web application foundation. Replace the existing Vite + React Router scaffold in `apps/web` with Next.js 15 App Router + shadcn/ui + Framer Motion + MSW-backed typed client. Vertical slice (Landing → Workspace) polished, 6 placeholder pages reachable.

## Current Phase
**✅ FOUNDATION COMPLETE — 40/40 tasks shipped.**

All 9 phases done. Web foundation is READY_WITH_LIMITATIONS:
- 13 pages reachable
- 4-validation gate green (typecheck, lint, 20/20 tests, build)
- Dev-server walk: all 13 routes return 200, 404 page returns 404
- Deferred: responsive visual walk at 360/768/1280/1920px (manual, browser)

See `VALIDATION_STATE.md` for the final report.

## Completed Work

### Phase 0 — Spec & plan
- [x] Design spec committed (commit `6b4b978`): `docs/superpowers/specs/2026-06-05-hukukos-web-foundation-design.md` (483 lines)
- [x] Implementation plan committed: `docs/superpowers/plans/2026-06-05-hukukos-web-foundation.md` (6778 lines, 9 phases, 40 tasks)

### Phase 1 — Scaffold & theme (all 6 tasks done; 11 commits total since Task 1)
- [x] **Task 1** (`e5ddeca`) — Replace Vite deps with Next.js 15.1.3 + React 19 + Radix UI + MSW + framer-motion
- [x] **Housekeeping** (`432441d`) — Unblock `pnpm --filter` (replace literal `msw: set this to true or false` placeholders with real booleans); remove empty `experimental: {}` block; add `Permissions-Policy` header
- [x] **Task 2** (`751788f`) — tsconfig.json + next.config.ts + tailwind.config.ts + postcss.config.mjs + next-env.d.ts
- [x] **Task 3** (`0b975cf`) — globals.css (light + dark HSL tokens, density modes, skip-link) + layout.tsx (3 fonts via next/font) + favicon.svg + providers.tsx (stub)
- [x] **Task 3 a11y amendment** (`49ba46d`) — Add real skip-link target: `<main id="main" tabIndex={-1} className="min-h-dvh outline-none">`
- [x] **Task 4** (`9a655d7`) — Install 25 shadcn/ui primitives (new-york, neutral) + components.json + utils.ts
- [x] **Task 4 sidebar config** (`fb5d8eb`) — Additive `--sidebar-*` CSS vars + `sidebar` color block + use-mobile hook + dep version bumps
- [x] **Task 4 review fixes** (`86df4e4`) — Retheme sidebar to brand palette (warm parchment + ink blue) + add `iconLibrary: "lucide"` + simplify use-mobile (use `mql.matches` only)
- [x] **Task 5** (`627af45`) — Mode provider (citizen/lawyer, localStorage-persisted) + useMode + ModeToggle + Vitest config + 3 tests
- [x] **Task 5 review fixes** (`04e5bd5`) — 2 FOOTGUN-3 regression tests (read-from-localStorage-on-mount + dataset-on-toggle) + extract `moduna geç` literal into `ModeStrings` (i18n coverage)
- [x] **Task 6** (`32d7b48`) — Full providers stack: ThemeProvider > QueryClientProvider > ModeProvider > MSWProvider > children + Toaster; MSW provider with SSR-safe init; typed browser stub
- [x] **Task 6 NIT** (`20e4a19`) — Document the intentional dataset double-write in ModeProvider

### Validation gate (Phase 1 close)
- `pnpm --filter @hukukos/web typecheck` → exit 0
- `pnpm --filter @hukukos/web lint` → exit 0 (one soft warning: Next.js ESLint plugin not configured; non-blocking)
- `pnpm --filter @hukukos/web test` → 5/5 passing

### Phase 2 — API client, schemas, MSW, health (all 6 tasks done; 8 commits)
- [x] **Task 7** (`c599e9d`) — Common Zod schemas (`common.ts`: IsoDateString, Id, NonEmptyString, Pagination, ApiError, HealthResponse) + partial index.ts barrel
- [x] **Task 8** (`381780c`) — 8 resource schema files (matter, agent-run, citation, document, source, template, setting, mcp-token) + extended index.ts barrel to full
- [x] **Task 8 review fixes** (`d412b1a`) — 2 Important + 5 Minor quality fixes: dedupe `Confidence` (matter ↔ citation), extract `DocumentFormat` enum, tighten `NonEmptyString` usage
- [x] **Task 9** (`89110e9`) — MSW handlers + fixtures + scripted agent run. 9 fixture files, state.ts (1.4s tick), handlers.ts (19 endpoints), replaced typed browser stub, generated `mockServiceWorker.js`, `node.ts` for Vitest
- [x] **Task 10** (`445c418`) — Typed API client + 7 TanStack Query hooks + root page redirect (`/` → `/pano`). 3 plan bug fixes applied (constructor message, z value-vs-type imports, mcp-tokens z import)
- [x] **Task 10 review fixes** (`60a5017`) — 9 mechanical fixes: dedupe dead 204 branch in client.ts, 6 type-only import warnings silenced, 2 query-key inconsistencies (useAgentRun, useDocument → plural)
- [x] **Task 11** (`e0c3ce3`) — Health check smoke page at `apps/web/src/app/(app)/pano/page.tsx` (26 lines, 'use client', useQuery → health.get, 5s refetch, Turkish strings)
- [x] **Task 12** (`f5fb609` + `88493f9`) — 2 test files (6 tests) + 1 critical bug fix. The fix: `BASE = window.location.origin ?? NEXT_PUBLIC_API_URL ?? 'http://localhost:8132'` (was `''` which caused `new URL('health', '/')` to throw). Plus `vitest.config.ts` `environmentOptions.jsdom.url = 'http://localhost:3000'`.

### Validation gate (Phase 2 close)
- `pnpm --filter @hukukos/web typecheck` → exit 0
- `pnpm --filter @hukukos/web lint` → exit 0 (no warnings after Task 10 fixes)
- `pnpm --filter @hukukos/web test` → 11/11 passing (5 mode-toggle + 3 schemas + 3 client)
- `pnpm --filter @hukukos/web build` → succeeds (verified during Task 10 review)

## In Progress
- [ ] **Task 18** — App shell: Topbar + UserMenu + SearchTrigger + Breadcrumb

## Remaining Work (23 tasks)
- **Phase 4** (Tasks 18-22): Topbar shell pieces + Dashboard + Matters list + breadcrumb hook
- **Phase 5** (Tasks 23-26): New Matter wizard (4 steps, citizen/lawyer, draft persistence)
- **Phase 6** (Tasks 27-29): Matter workspace (3-column layout, agent panel, timeline drawer)
- **Phase 7** (Tasks 30-31): Agent run full page + TimelineStep test
- **Phase 8** (Tasks 32-36): Citation components + Sources page + Document preview + Export + 3 placeholder pages
- **Phase 9** (Tasks 37-40): Final test sweep (15 tests total), wire workspace topbar breadcrumbs, `docs/product/web-ux.md`, final integration check

### Phase 3 — Landing + Login + 404 (Tasks 13-16 done; 16 of 40)
- [x] **Task 13** (`94c53ea` + `a76b08d` + `c5305a9`) — 9 new files: marketing layout, marketing-header, marketing-footer, theme-toggle, 4 state components (empty/loading/error/success) + barrel.
- [x] **Task 14** (`5ce3e26` + `287c7cf`) — 9 new files: 7 landing section components + barrel + composing `(marketing)/page.tsx`. 5 IMPORTSANT review fixes (scroll offset, nested main, WCAG contrast, MCP template literal, ArrowRight aria-hidden).
- [x] **Task 15** (`e19d035` + `291204f`) — 2 new files: `login-form.tsx` (react-hook-form + zod) + `page.tsx`. 5 IMPORTSANT review fixes (noValidate, a11y, RHF isSubmitting, mountedRef) + 2 NITs.
- [x] **Task 16** (`5acba89`) — 1 new file: `app/not-found.tsx` (14-line static 404). Inline implementation.

### Phase 4 — App shell, Dashboard, Matters list (Task 17 done; 17 of 40)
- [x] **Task 17** (`c59c17b` + `73f6334`) — 2 new files: `sidebar.tsx` (5 nav items with usePathname active state) + `app-shell/index.ts` partial barrel. Spec deviations: barrel exports only 3 of 7 names (5 components don't exist yet), removed unused FileText import. 1 IMPORTSANT review fix (aria-current='page' for active nav), 6 NIT fixes (nav aria-label, removed redundant data-mode, removed unused useMode, added overflow-y-auto, condensed barrel comment, added active-state matcher comment).
- **Phase 5** (Tasks 23-26): New Matter wizard (4 steps, citizen/lawyer, draft persistence)
- **Phase 6** (Tasks 27-29): Matter workspace (3-column layout, agent panel, timeline drawer)
- **Phase 7** (Tasks 30-31): Agent run full page + TimelineStep test
- **Phase 8** (Tasks 32-36): Citation components + Sources page + Document preview + Export + 3 placeholder pages
- **Phase 9** (Tasks 37-40): Final test sweep (15 tests total), wire workspace topbar breadcrumbs, `docs/product/web-ux.md`, final integration check

### Phase 3 — Landing + Login placeholder (Tasks 13, 14, 15 done; 15 of 40)
- [x] **Task 13** (`94c53ea` + `a76b08d` + `c5305a9`) — 9 new files: marketing layout, marketing-header, marketing-footer, theme-toggle, 4 state components (empty/loading/error/success) + barrel.
- [x] **Task 14** (`5ce3e26` + `287c7cf`) — 9 new files: 7 landing section components + barrel + composing `(marketing)/page.tsx`. 5 IMPORTSANT review fixes (scroll offset, nested main, WCAG contrast, MCP template literal, ArrowRight aria-hidden).
- [x] **Task 15** (`e19d035` + `291204f`) — 2 new files: `login-form.tsx` (react-hook-form + zod) + `page.tsx`. 5 IMPORTSANT review fixes (noValidate to prevent native validation conflict with zod, aria-describedby/aria-invalid/role=alert for a11y, RHF isSubmitting replaces local state for race-free submit + try/finally, mountedRef guards 350ms timer against unmount) + 2 NIT fixes (Turkish 'Parola gerekli' zod message, 'Parola' placeholder instead of bullets). All 11 tests pass.
- **Phase 4** (Tasks 17-22): App shell (Sidebar, Topbar, UserMenu, SearchTrigger, Breadcrumb) + Dashboard + Matters list + breadcrumb hook
- **Phase 5** (Tasks 23-26): New Matter wizard (4 steps, citizen/lawyer, draft persistence)
- **Phase 6** (Tasks 27-29): Matter workspace (3-column layout, agent panel, timeline drawer)
- **Phase 7** (Tasks 30-31): Agent run full page + TimelineStep test
- **Phase 8** (Tasks 32-36): Citation components + Sources page + Document preview + Export + 3 placeholder pages
- **Phase 9** (Tasks 37-40): Final test sweep (15 tests total), wire workspace topbar breadcrumbs, `docs/product/web-ux.md`, final integration check

### Phase 3 — Landing + Login placeholder (Tasks 13, 14 done; 14 of 40)
- [x] **Task 13** (`94c53ea` + `a76b08d` + `c5305a9`) — 9 new files: marketing layout, marketing-header, marketing-footer, theme-toggle, 4 state components (empty/loading/error/success) + barrel. 3 follow-up commits: drop duplicate `id="main"`, add a11y roles + semantic footer headings.
- [x] **Task 14** (`5ce3e26` + `287c7cf`) — 9 new files: 7 landing section components (Hero, AudienceSection, FeatureGrid, SourceGroundedSection, MCPInfraSection, SafetySection, LandingCTA) + barrel + composing `(marketing)/page.tsx`. Spec compliance: ✅ MATCH on all 9 files. Code review flagged 5 IMPORTSANTs, all fixed: (1) added `scroll-padding-top: 5rem` to html so anchor nav lands below sticky header; (2) dropped inner `<main>` from marketing layout (root layout owns the single main landmark); (3) safety-section warning card title uses amber-700/300 for WCAG AA contrast; (4) source-grounded "Yüksek güven" pill now uses solid bg-success + text-success-foreground; (5) MCP SDK `<code>` uses template literal. Plus 2 NIT fixes (aria-hidden on ArrowRight icons). All 11 tests pass.
- **Phase 4** (Tasks 17-22): App shell (Sidebar, Topbar, UserMenu, SearchTrigger, Breadcrumb) + Dashboard + Matters list + breadcrumb hook
- **Phase 5** (Tasks 23-26): New Matter wizard (4 steps, citizen/lawyer, draft persistence)
- **Phase 6** (Tasks 27-29): Matter workspace (3-column layout, agent panel, timeline drawer)
- **Phase 7** (Tasks 30-31): Agent run full page + TimelineStep test
- **Phase 8** (Tasks 32-36): Citation components + Sources page + Document preview + Export + 3 placeholder pages
- **Phase 9** (Tasks 37-40): Final test sweep (15 tests total), wire workspace topbar breadcrumbs, `docs/product/web-ux.md`, final integration check

## Files Changed So Far (since Task 1 baseline)
| File | Status | Notes |
|------|--------|-------|
| `apps/web/package.json` | MODIFIED | Next 15.1.3, React 19, Radix, MSW, shadcn deps; CLI bumped radix/cmdk/next-themes/sonner patches |
| `apps/web/.env.example` | MODIFIED | NEXT_PUBLIC_USE_MOCKS, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_APP_NAME |
| `apps/web/tsconfig.json` | REPLACED | extends tsconfig.base.json, paths `@/*` → `./src/*` |
| `apps/web/next.config.ts` | CREATED | transpilePackages, 4 security headers (X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy) |
| `apps/web/tailwind.config.ts` | CREATED | shadcn tokens + sidebar color block + animations |
| `apps/web/postcss.config.mjs` | CREATED | tailwindcss + autoprefixer |
| `apps/web/next-env.d.ts` | CREATED | standard Next 15 template |
| `apps/web/components.json` | CREATED | shadcn config: new-york, neutral, cssVariables, iconLibrary: lucide |
| `apps/web/vitest.config.ts` | CREATED | jsdom + setup + globals + `@` alias |
| `apps/web/public/favicon.svg` | CREATED | Ink-blue rounded square with H/T mark |
| `apps/web/src/app/globals.css` | CREATED | Light + dark HSL tokens, density modes, skip-link, font-feature-settings |
| `apps/web/src/app/layout.tsx` | CREATED | 3 fonts via next/font, lang="tr", skip-link with real target, metadata |
| `apps/web/src/app/providers.tsx` | REPLACED | Full providers stack: Theme > Query > Mode > MSW > children + Toaster |
| `apps/web/src/components/ui/*.tsx` (25 files) | CREATED | shadcn primitives (new-york, neutral) |
| `apps/web/src/lib/utils.ts` | CREATED | `cn` helper |
| `apps/web/src/lib/hooks/use-mobile.tsx` | CREATED | `useIsMobile` (simplified to mql.matches) |
| `apps/web/src/lib/i18n/types.ts` | CREATED | `Mode`, `ModeStrings` |
| `apps/web/src/lib/i18n/strings.ts` | CREATED | Turkish strings for both modes (28 fields each) |
| `apps/web/src/lib/mode/mode-provider.tsx` | CREATED | Provider with FOOTGUN-3 dataset writes + comment |
| `apps/web/src/lib/mode/use-mode.ts` | CREATED | Hook with null-check throw |
| `apps/web/src/lib/mode/index.ts` | CREATED | Barrel |
| `apps/web/src/components/app-shell/mode-toggle.tsx` | CREATED | UI toggle (Scale/User icons) |
| `apps/web/src/mocks/provider.tsx` | CREATED | MSWProvider with SSR-safe init |
| `apps/web/src/mocks/browser.ts` | CREATED | Typed worker stub (Task 9 replaces) |
| `apps/web/src/test/setup.ts` | CREATED | `@testing-library/jest-dom/vitest` |
| `apps/web/src/test/components/mode-toggle.test.tsx` | CREATED | 5 tests (3 core + 2 FOOTGUN-3 regression) |
| `pnpm-workspace.yaml` | MODIFIED | Replaced literal placeholders with real booleans |
| `pnpm-lock.yaml` | MODIFIED | +2715 lines initial + dep version bumps |
| `docs/superpowers/specs/2026-06-05-hukukos-web-foundation-design.md` | NEW | Spec (483 lines) |
| `docs/superpowers/plans/2026-06-05-hukukos-web-foundation.md` | NEW | Plan (6778 lines) |
| `apps/web/vite.config.ts` | DELETED | |
| `apps/web/index.html` | DELETED | |
| `apps/web/postcss.config.js` | DELETED | |
| `apps/web/tailwind.config.js` | DELETED | |
| `apps/web/tsconfig.tsbuildinfo` | DELETED | |
| `apps/web/dist/` | DELETED | |
| `apps/web/.turbo/` | DELETED | |
| `apps/web/src/` (Vite-era) | DELETED | |
| `apps/web/public/` (Vite-era) | DELETED | |

## Commands Already Run (this session, Phase 1)
```bash
pnpm install                                              # initial, +2715 lines
pnpm --filter @hukukos/web typecheck                      # 5x during the phase
pnpm --filter @hukukos/web test                           # 2x during the phase
pnpm dlx shadcn@latest add <25 primitives> --yes --overwrite  # Task 4
git add ... && git commit -m "..."                        # 11 commits
```

## Validation Results So Far
| Check | Command | Result | Notes |
| ----- | ------- | ------ | ----- |
| Install | `pnpm install` | PASS | +2715 lines initial + dep bumps |
| Typecheck (per task) | `pnpm --filter @hukukos/web typecheck` | PASS | 5x checked, all clean |
| Lint (final) | `pnpm --filter @hukukos/web lint` | PASS | Soft warning: Next ESLint plugin not configured (non-blocking) |
| Tests (final) | `pnpm --filter @hukukos/web test` | PASS | 5/5 passing in mode-toggle.test.tsx |
| Build | `pnpm --filter @hukukos/web build` | NOT RUN | Will run in Phase 9 final integration |

## Known Issues / Blockers
- **None for Phase 1.** All review findings addressed; remaining NITs (Task 5 N-2..N-7) explicitly deferred per the reviewer.
- **NIT-2 surfaced to Task 7:** `staleTime: 30_000` default in QueryClient is fine for general queries, but the 1.4s scripted agent run may want `staleTime: 0` per-query or explicit `invalidateQueries` on mutation success. Decision deferred to Task 7 implementer.

## Decisions Made (this session)
1. Worked on main, not in a worktree (Vite replacement; no parallel work to protect).
2. No `@hukukos/api-client` package — typed client lives in `apps/web/src/lib/api/`.
3. Subagent-driven execution (Sonnet for implementation, Haiku for reviews).
4. Split `types.ts` and `strings.ts` per plan file list (plan Step 1 had them merged; corrected).
5. Used `const current = strings[mode]` pattern (plan's literal `strings.modeToggleCitizen` would fail typecheck against `Record<Mode, ModeStrings>`).
6. Added `data-density` setter in ModeProvider (FOOTGUN-3 fix).
7. Re-themed sidebar to brand palette (warm parchment + ink blue, not stock shadcn cool gray + cobalt).
8. Typed `mocks/browser.ts` worker.start with `StartOptions` from msw/browser.

See `.claude/session/DECISIONS.md` for the full table with reasons and alternatives considered.

## Exact Resume Instructions

1. Read this file.
2. Read `.claude/session/TASK_STATE.md` for the full task list with status.
3. Read `.claude/session/DECISIONS.md` for the locked decisions.
4. Confirm git state: `git log --oneline -3` (should show `20e4a19` on top).
5. Confirm install is still healthy: `pnpm install`.
6. Run the Phase 1 validation gate one more time:
   ```bash
   pnpm --filter @hukukos/web typecheck
   pnpm --filter @hukukos/web lint
   pnpm --filter @hukukos/web test
   ```
   All should be green.
7. Open `docs/superpowers/plans/2026-06-05-hukukos-web-foundation.md`, find **Task 7: Common Zod schemas** (line ~1171 in the plan), and execute.
8. **Plan fix to apply when convenient:** The plan's Step 1 in Task 5 (lines 764-825) still has the merged `types.ts`+`strings.ts` code. Update to reflect the actual split.
9. Continue dispatching subagents per the subagent-driven-development skill: implementer (Sonnet) → spec reviewer (Haiku) → code quality reviewer (Haiku) → mark complete.
10. After Task 12 (end of Phase 2), the API client + MSW will be live. Natural checkpoint to update this handoff.

## Context Status
- This session: 69% context used. Phase 1 complete; Phase 2 is 6 tasks but the schema + MSW work is much more complex than Phase 1.
- Recommended: resume in a fresh session, loading only this handoff + the plan file. The plan has full step-by-step code for every remaining task.
