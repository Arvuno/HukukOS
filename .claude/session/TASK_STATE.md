# Task State

## Task List (from plan: docs/superpowers/plans/2026-06-05-hukukos-web-foundation.md)

### Phase 1 — Scaffold & theme
- [x] **Task 1** Replace Vite deps with Next.js — DONE (commit e5ddeca, reviews PASSED/APPROVED)
- [ ] **Task 2** Configure TypeScript, Next.js, Tailwind, PostCSS
- [ ] **Task 3** Global styles, design tokens, fonts
- [ ] **Task 4** Install shadcn/ui primitives
- [ ] **Task 5** Mode provider + ModeToggle component + test
- [ ] **Task 6** Providers stack (theme + query + mode + MSW placeholder)

### Phase 2 — API client, schemas, MSW, health
- [x] **Task 7** Common Zod schemas
- [x] **Task 8** Resource schemas (matter, agent-run, citation, document, source, template, setting, mcp-token)
- [x] **Task 9** MSW handlers + fixtures + browser worker
- [x] **Task 10** Typed API client + TanStack Query hooks
- [x] **Task 11** Health check smoke page
- [x] **Task 12** Unit tests for typed client + schemas

### Phase 3 — Landing + Login + 404
- [x] **Task 13** Marketing layout + header + footer + states components — DONE (commits 94c53ea + a76b08d + c5305a9)
- [x] **Task 14** Landing page sections (7 components) — DONE (commits 5ce3e26 + 287c7cf)
- [x] **Task 15** Login placeholder page — DONE (commits e19d035 + 291204f)
- [x] **Task 16** 404 page — DONE (commit 5acba89, inline implementation)

### Phase 4 — App shell, Dashboard, Matters list
- [x] **Task 17** Sidebar — DONE (commits c59c17b + 73f6334)
- [x] **Task 18** Topbar + UserMenu + SearchTrigger + Breadcrumb — DONE (commit c8c6295, mechanical plan-spec, no review needed)
- [x] **Task 19** App shell layout (composes Sidebar + Topbar for (app) route group) — DONE (commit 3993cbc, applied plan deviation: `<div>` instead of `<main id="main">` to avoid nested-main bug from root layout)
- [x] **Task 20** Dashboard — DONE (commit abc7db6, removed unused CardContent import per noUnusedLocals)
- [x] **Task 21** Matters list page + table — DONE (commit adf3230, applied a11y: aria-hidden on icons, aria-label + type="search" on Input)
- [x] **Task 22** Active-route breadcrumb hook — DONE (commit 5650e8a, hooks into topbar — Phase 4 complete)
- [x] **Task 23** Wizard primitives + step test — DONE (commit 2e32971; deviation: STORAGE_VERSION/Draft moved to comments because TS 5.7 strict flagged module-scope unused; data/setData renamed to _data/_setData)
- [x] **Task 24** Wizard 4 step bodies + form — DONE (commit a0c0e25; 3 deviations: strings is Record<Mode, ModeStrings> not flat, used MatterCreateT directly, simplified wizard-shell to stateless)
- [x] **Task 25** Wizard page — DONE (commit 9508d89)
- [x] **Task 26** Typecheck + lint pass — DONE (no fixes needed, both green)
- [x] **Task 27** Matter nav + agent panel + workspace header — DONE (commit fe16e14; partial barrel w/ TimelineDrawer placeholder; strings indexed by mode)
- [x] **Task 28** Timeline drawer + step components — DONE (commit 802b124; 6 new files, extended workspace barrel)
- [x] **Task 29** Workspace layout + overview tab — DONE (commit e979c83; subagent completed files then hit 429 rate-limit, orchestrator took over validation+commit; both files use Next 15 async params pattern; layout uses <div> not <main> to avoid nested-main — Phase 6 complete)

### Phase 5 — New Matter wizard
- [ ] **Task 23** Wizard primitives (shell, step, nav, summary) + test
- [ ] **Task 24** Wizard 4 step bodies + form
- [ ] **Task 25** Wizard page
- [ ] **Task 26** Typecheck + lint pass

### Phase 6 — Matter workspace shell
- [ ] **Task 27** Matter nav + agent panel + workspace header
- [ ] **Task 28** Timeline drawer + step types
- [ ] **Task 29** Workspace layout + overview tab

### Phase 7 — Agent timeline (full page + tested)
- [ ] **Task 30** Agent run timeline full page
- [ ] **Task 31** TimelineStep test

### Phase 8 — Citations, document preview, placeholder pages
- [ ] **Task 32** Citation components + test
- [ ] **Task 33** Sources full page
- [ ] **Task 34** Document preview + scroll sync
- [ ] **Task 35** Export screen
- [ ] **Task 36** Placeholder pages (Kaynak Yönetimi, Ayarlar, API Anahtarları)

### Phase 9 — Tests + product docs + final integration
- [ ] **Task 37** Final unit test sweep (15 tests total)
- [ ] **Task 38** Wire workspace topbar breadcrumbs
- [ ] **Task 39** `docs/product/web-ux.md`
- [ ] **Task 40** Final integration check (typecheck + lint + test + build + visual walk)

## Do Not Forget
- All 13 pages reachable: Landing, Login, Dashboard, Matters list, New Matter wizard, Matter workspace, Agent run timeline, Source/citation panel, Document preview, Export, Legal sources admin, Settings, MCP/API tokens.
- Citizen/lawyer mode toggles 5 things: wizard copy, workspace density, template override visibility, missing-info surface, disclaimer copy.
- `localStorage["hukukos.mode"]` = `"citizen" | "lawyer"`, default `"citizen"`.
- Wizard drafts persist to `localStorage["hukukos.wizard.matter"]`.
- MSW is browser-only; `NEXT_PUBLIC_USE_MOCKS=false` swaps to the real API.
- shadcn lives in `apps/web/components/ui/`, NOT in `@hukukos/ui`.
- All 4 tested components: `ModeToggle`, `WizardStep`, `TimelineStep`, `CitationSidebar`.
- 4 fixture matters, scripted agent run advances every 1.4s.
- The plan has a known cosmetic bug: Task 1 Step 1 still references `@hukukos/api-client` in its code block. This is fixed in the actual committed `package.json`. When updating the plan later, remove that line.

## Deferred But Required Before Final Verdict
- [ ] **Task 40** final integration: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` all green; visual walk of all 13 pages at 360/768/1280/1920px; mock on + off both work.
- [ ] `docs/product/web-ux.md` exists and covers the 10 sections in the plan.
- [ ] All 4 tested components have passing tests (15 tests total).
