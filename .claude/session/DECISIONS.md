# Decisions

| Decision | Reason | Alternatives Considered |
|----------|--------|--------------------------|
| Replace Vite with Next.js 15 App Router | Brief requires Next.js; existing scaffold was placeholder | Keep Vite + add Next sibling (rejected — two stacks) |
| shadcn in `apps/web/components/ui/`, NOT in `@hukukos/ui` | shadcn is copy-in; placing in shared package is anti-pattern; the brief explicitly mentioned shadcn in the web foundation | Add shadcn to `@hukukos/ui` (rejected — wrong layer) |
| Tailwind 3.4 (not 4) | Matches monorepo convention; `@hukukos/ui` is on 3.4 | Tailwind 4 (rejected — separate migration) |
| shadcn New York + neutral + CSS variables | Premium feel, legal-trust palette | Default (rejected — too generic) |
| MSW v2 (browser worker) | Best demo realism, swappable via env var | Module-level flag (rejected — too shallow) |
| Hand-written Zod wrappers, not generated types | Keep foundation lean; can swap to generated later | Generated from OpenAPI (deferred) |
| No `@hukukos/api-client` package | Typed client lives in `apps/web/src/lib/api/`; extraction is future work | Create the package (rejected — YAGNI) |
| Login placeholder (no real auth) | Spec non-goal; explicit | Real auth (deferred) |
| Turkish-only UI; strings centralized in `lib/i18n/strings.ts` | Domain is Turkish; i18n adds no value at this stage; strings centralized so future i18n is a swap | next-intl now (rejected — over-engineering) |
| Mode toggle persists in `localStorage["hukukos.mode"]` | Spec non-goal: no server persistence | Cookie/session (rejected — out of scope) |
| Vertical slice (Landing → Workspace) polished; 6 placeholders | Brief is huge; vertical slice forces design system + state + API to actually work | Build all 13 to same depth (rejected — shallow everywhere) |
| Subagent-driven execution | User chose this; clean context per task; faster iteration | Inline execution (rejected — context pressure) |
| Sonnet for implementation, Haiku for reviews | Skill's model-selection guidance: implementer needs integration judgment, reviewers are mechanical | Single model (rejected — wastes tokens) |
| Work on main, not in worktree | Replacing entire Vite app; no parallel work to protect; user has been on main | Worktree (rejected — unnecessary overhead for clean replace) |
| Polish Turkish serif typography (Source Serif 4) | Petitions read as legal documents, not blog posts; supports "premium, clean, modern, professional" brief | Sans-serif (rejected — too SaaS) |
| Ink blue primary `hsl(220 40% 28%)` | "Legal trust" — not startup purple, not generic | Other blue (rejected — too bright) |
| 1.4s scripted agent run in MSW | ~12s for 7-step transition; feels natural, not jittery | Faster (rejected — feels fake) |

## Confirmed during execution
- The `package.json` from the plan had a reference to `@hukukos/api-client` that doesn't exist. Removed during Task 1 implementation. The plan file should be updated to reflect this (cosmetic).
- Task 3 added a `providers.tsx` stub (3 lines) so the import in `layout.tsx` resolves. Real providers stack lands in Task 5/6. This is intentional.
- Task 3 added a real skip-link target: `<main id="main" tabIndex={-1} className="min-h-dvh outline-none">`. The plan only had `<a href="#main">` with no `id="main"` on any element — code quality review caught this. Fix committed as `49ba46d`.

## Downstream footguns flagged during Task 3 code review
- **FOOTGUN-1 (Task 4):** `pnpm dlx shadcn@latest add ...` may try to modify `globals.css` with stock tokens, clobbering our `--success`/`--warning` HSL tokens, `body { font-feature-settings }` typography, density-mode attribute selectors, and `body { @apply font-serif }` choice. After Task 4, verify `globals.css` is unchanged; re-apply our block if not.
- **FOOTGUN-2 (later):** `robots: { index: false, follow: false }` in `layout.tsx` is unconditional — will block production indexing. Not a concern for dev/demo, but revisit before any production deploy (no current task covers this; out of scope for v0.2).
- **FOOTGUN-3 (Task 5):** `[data-density='comfortable'|'compact']` CSS rules have no JS setter yet. Task 5's `ModeProvider` must write `data-density` to `document.documentElement` (mirror the `data-mode` setter it already has).

## Task 4 review findings + resolutions (commit 86df4e4)
- **Sidebar palette (IMPORTANT-1):** Replaced stock shadcn `--sidebar-*` tokens (cool gray + cobalt focus ring) with brand-aligned warm parchment + ink blue values. The sidebar will now visually belong to the workspace, not look like a foreign strip. Light/dark both rethemed.
- **`components.json` iconLibrary (IMPORTANT-3):** Added `"iconLibrary": "lucide"` for forward-compat.
- **`useIsMobile` (NIT-1 + IMPORTANT-2 deferred):** Switched to `mql.matches` as the single source of truth (was using both `innerWidth` and MQL — risk of drift). Added TODO comment for the latent SSR/hydration hazard — revisit before Task 17 (when Sidebar first mounts).
- **NIT-2 (skeleton.tsx missing React import):** Skipped — relies on global namespace, typecheck passes, no consumer breakage.
- **NIT-3 (Sidebar Sheet spread-props footgun):** Skipped — upstream shadcn vendored code, not in scope to modify.

## Task 5 review findings + resolutions (commit 04e5bd5)
- **FOOTGUN-3 regression tests (IMPORTANT-1):** Added 2 tests in `mode-toggle.test.tsx` — read-from-localStorage-on-mount and dataset-writes-on-toggle. The first 3 tests would have passed if the FOOTGUN-3 wiring was regressed; these two would have failed. Test count: 3 → 5.
- **Hardcoded Turkish literal in ModeToggle tooltip (IMPORTANT-2):** Extracted `moduna geç` into `ModeStrings` as `modeToggleSwitchToCitizen` + `modeToggleSwitchToLawyer`, populated in both records, used in `mode-toggle.tsx`. One less literal bypassing the i18n registry.
- **N-1..N-7 NITs:** All deferred to Task 6 polish pass per reviewer recommendation.

## Task 12 review findings + resolutions (commits f5fb609, 88493f9)
- **Latent production bug (found by implementer while running tests, fixed in f5fb609):** The plan's `client.ts` had `const BASE = (typeof window !== 'undefined' ? '' : ...)` and `buildUrl` did `new URL(path, \`${BASE}/\`)`. In the browser, BASE = '', so the base URL became `/`. While real browsers may resolve `new URL('health', '/')` to the current origin, **jsdom throws `TypeError: Invalid base URL: /`** (matching the WHATWG URL spec). Without the fix, ALL Vitest tests of the client would fail at URL construction before MSW could intercept. The fix is the standard browser pattern: `const BASE = (typeof window !== 'undefined' ? window.location.origin : process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:8132');`. Also added `environmentOptions.jsdom.url = 'http://localhost:3000'` to vitest.config.ts so jsdom's `window.location.origin` is a real http URL during tests (default `about:blank` would return an opaque origin and still fail).
- **Spec review:** ✅ All 6 tests verbatim from plan. 11/11 passing. Two-commit split (fix first, tests second) is correct bisectable practice.
- **NIT-1 (deferred to Task 9 follow-up, not done in Task 12):** The MSW `state.ts` `resetRuns()` clobbering `run_01KIRA` complete status is still dead code. Will revisit in a later test pass.

## Task 11 review findings + resolutions (commit e0c3ce3)
- **Spec + code review:** ✅ APPROVED. File is verbatim from plan (26 lines, 'use client', useQuery with 5s refetch, Turkish strings, shadcn tokens). Single combined review because task is trivial.

## Task 10 review findings + resolutions (commits 445c418, 60a5017)
- **Plan bug fixes (3 applied in 445c418):**
  1. `client.ts` `ApiClientError` constructor: `super(\`${code}: ${message}\`)` → `super(\`ApiClientError ${status} ${code}\`)` (the original referenced `message` which was not in scope).
  2. `client.ts` imports: `import type { ZodType }` → `import { z, type ZodType }` (needed for `z.infer` value-position).
  3. `mcp-tokens.ts` needed `import { z } from 'zod';` for `z.never()`.
- **Extra fix in 445c418:** Removed dead `import { ApiError } from './schemas/common';` from `client.ts` (would have failed `noUnusedLocals`).
- **Code review (60a5017) — 9 mechanical fixes:**
  1. Dead 204 branch in `client.ts:48` removed (204 implies `res.ok === true`, so the inside-block 204 short-circuit was unreachable).
  2-7. 6 type-only import warnings silenced via `type` modifier (`MatterCreate`, `AdvanceInput`, `ExportRequest`, `SettingsPatch`, `McpTokenCreate`, plus `client.ts` `z` + `ZodType`).
  8-9. Query key consistency: `useAgentRun` `['agent-run', id]` → `['agent-runs', id]`; `useDocument` `['document', id]` → `['documents', id]`.
- **NIT-2 from Task 6 (resolved):** The 1.4s scripted agent run polling is handled by the explicit `refetchInterval: 2000` callback in `useAgentRun`, bypassing the global `staleTime: 30_000`. Implicitly resolved.

## Task 9 review findings + resolutions (commit 89110e9)
- **Spec + code review:** ✅ APPROVED. 19/19 endpoints, all 9 fixtures, state.ts logic correct, browser.ts replaced, mockServiceWorker.js present, package.json updated.
- **2 Important items + 10 Minor items surfaced, ALL explicitly deferred to Task 12** (test pollution concerns):
  - Important: inconsistent deep-clone of `matterFixtures` (pushed to original array, not cloned like `mcpTokens`)
  - Important: module-init `startScriptedRun()` setInterval (leaks in Vitest workers)
  - Minor: dead `mocks/fixtures/index.ts` barrel, advance handler ignores `action` field, type assertions on request bodies, timer never cleared, etc.
- **Decision:** Don't fix in Task 9 (out of scope, would expand surface). Address in Task 12 if tests surface them; otherwise document as known limitations.

## Task 8 review findings + resolutions (commits 381780c, d412b1a)
- **Spec review:** ✅ Spec compliant line-by-line. All 8 files match plan verbatim, `*T` convention followed, barrel order correct, typecheck passes, no extras.
- **Code quality (2 Important + 5 Minor):** All 7 items fixed in commit `d412b1a`:
  - Important #1: `Confidence` enum was duplicated inline in `matter.ts:23` (also exported from `citation.ts`). Fixed by importing `Confidence` from `./citation`.
  - Important #2: `Document.format` triplicated in `document.ts`. Fixed by extracting `DocumentFormat` enum.
  - Minor #1-4: `McpToken.prefix`, `McpToken.scopes` (×2), `Marginalium.anchor`, `Settings.displayName` — all `z.string()` → `NonEmptyString` for semantic clarity.

## Task 7 review findings + resolutions (commit c599e9d)
- **Spec compliance:** ✅ Approved. All 7 exports + 2 inferred types present, partial barrel correctly omits future resource schemas.
- **Code quality:** ✅ Approved, with 2 NITs logged for downstream:
  - **NIT-A (latent integration risk, surfaced to Task 11):** The real `/health` handler in `apps/api/src/routes/health.ts` (out of scope, not modified) does not return the `uptime` / `degraded` / `down` shape that `HealthResponse` validates. Task 9's MSW health handler MUST return the full shape. Task 11's health page will work in MSW mode; if the real API is wired in, the schema will reject the response and the page will error — fix `apps/api` shape first.
  - **NIT-B (naming convention `*T` vs `*Schema`):** The plan and implementer used `*T` suffix for inferred types (`ApiErrorT`, `HealthResponseT`). The reviewer flagged a possible codebase convention using `*Schema` no-suffix elsewhere (in `apps/api` / `packages/database`, which are out of scope for the web foundation). **Decision:** follow the plan's `*T` convention for consistency within `apps/web/src/lib/api/schemas/`. If `apps/api` later adopts Zod and uses a different convention, normalization can happen at the integration boundary.

## Task 6 review findings + resolutions (commit 20e4a19)
- **Typed stub (acknowledged deviation):** `mocks/browser.ts` types `start` with `StartOptions` from `msw/browser` so the consumer's `{ onUnhandledRequest: 'bypass' }` argument typechecks. Non-functional improvement, no spec break.
- **NIT-1 (batched from Task 5):** Added comment in `mode-provider.tsx` explaining the intentional dataset double-write (sync in setMode + effect after hydration). Cheap, idempotent, covers both entry points.
- **NIT-2 (surfaced to Task 7):** `staleTime: 30_000` default is fine for the demo. The 1.4s scripted agent run should use `staleTime: 0` on its query OR rely on `invalidateQueries` on mutation success. Decision deferred to Task 7 implementer.
- **NIT-3 (deferred):** Loading div in `mocks/provider.tsx` has no `role="status"` / `aria-live="polite"`. Optional polish.

## Task 13 review findings + resolutions (commits 94c53ea, a76b08d, c5305a9)
- **Spec compliance:** ✅ 8/9 files MATCH exactly. The 1 divergence: `<main id="main"">` in the marketing layout was reduced to `<main>` (no id) because the root `app/layout.tsx` already provides `<main id="main" tabIndex={-1}>` as the skip-link target. Adding a second `id="main"` would produce duplicate IDs in the rendered DOM. Fix committed separately as `a76b08d` with a comment explaining the rationale.
- **Code quality:** APPROVED with 3 a11y IMPORTANTs (out of scope to leave open):
  1. `LoadingSkeleton` — no `role="status"` or `aria-label`; screen-reader users get no feedback while async data loads. Fixed: wrapped each shape in `<div role="status" aria-label="Yükleniyor">` with a `LOADING_LABEL` constant for DRY.
  2. `ErrorState` — no `role="alert"`; errors would be silent for screen readers. Fixed: added `role="alert"` to the outer container (WCAG 4.1.3).
  3. `MarketingFooter` — column headings "Ürün" / "Geliştirici" / "Hukuki" were styled `<p>` elements. Fixed: changed to semantic `<h2>` so heading-list navigation and SEO structure work.
  4. `SuccessState` — NIT-level a11y gap (no `role="status"`); fixed preemptively for consistency with LoadingSkeleton.
- **Architectural concern (DEFERRED, pre-existing):** The marketing layout still emits a `<main>` element which nests inside the root layout's `<main>`. The duplicate id issue was fixed (a76b08d), but the nested `<main>` landmark remains. This breaks the ARIA "main" landmark model (only one `<main>` per page should be visible) but doesn't crash anything. **Decision:** Out of scope for Task 13. Revisit when (app) route group lands in Phase 4 — at that point we can decide between (a) moving the skip-link target to whichever layout owns the actual content, or (b) replacing the marketing layout's inner `<main>` with a plain `<div className="flex-1">`. Logged in CURRENT_HANDOFF.md.
- **NITs (NIT-only, deferred to future polish pass):** Both Giriş and Başla link to /giris (could be distinguished); theme-toggle `aria-label` is static (could be context-aware); `#mcp` anchor has no target yet (footer link is a placeholder for now); magic numbers 4 + 7 in skeleton could be props; hardcoded "© 2026" needs build-time constant if app lives past 2027.

## Task 14 review findings + resolutions (commits 5ce3e26, 287c7cf)
- **Spec compliance:** ✅ All 9 files MATCH the plan verbatim. No divergences.
- **Code quality:** 5 IMPORTSANT findings, all fixed in `287c7cf`:
  1. **Sticky-header scroll offset missing globally.** Added `scroll-padding-top: 5rem` to `html` in globals.css so anchor navigation lands below the h-16 sticky marketing header. Belt-and-suspenders: belt was enough; suspenders (`scroll-margin-top` on `[id]`) deferred.
  2. **Nested `<main>` (still present after Task 13 fix).** The Task 13 fix removed the duplicate `id` but left the second `<main>` element. The reviewer's recommended resolution: replace the marketing layout's inner `<main className="flex-1">` with `<div className="flex-1">` (HTML-invalid nested `<main>` and breaks ARIA "main" landmark model). Applied. The skip-link still works because the root layout's main is the only main.
  3. **`text-warning` fails WCAG AA on `bg-card`.** The `SafetySection` second card title used `text-warning` (HSL `38 90% 48%`) on `bg-card` (near-white) — contrast ~2.0:1, below the 4.5:1 minimum. **Decision:** local fix using `text-amber-700 dark:text-amber-300` on the CardTitle (icon stays in `text-warning` for semantic color). Did NOT change the `--warning` HSL token because (a) the change is local to this card, (b) deeper amber would shift the design system, (c) other potential users of the warning token may want the brighter color.
  4. **`text-success` on `bg-success/10` low contrast in the "Yüksek güven" pill.** Same family of issue. Fixed by switching to solid `bg-success` + `text-success-foreground` (high contrast green-on-cream). Dot also switched to `bg-success-foreground` for visual balance.
  5. **MCP SDK `<code>` JSX string-trick unreadable.** Replaced `{'{ HukukOS }'}` with a single template literal `{`import { HukukOS } from '@hukukos/sdk'`}` so the source reads naturally.
- **Architectural concern (still DEFERRED, intentional):** `#avukatlar` is placed on a child Card of `#vatandaslar`. The plan authored this design — the Avukatlar card has its own id so the header nav can target it. The reviewer's concern (clicking `#avukatlar` lands on a card with its parent section's heading scrolled off) is mitigated by the new `scroll-padding-top`. The deeper UX issue (Vatandaşlar card has no id; only the section does) is by spec. Not changing the structure.
- **NITs applied:** 2 small wins — added `aria-hidden` to decorative ArrowRight icons in hero and landing-cta.
- **NITs deferred:** `text-balance`/`text-pretty` duplicated in globals.css (Tailwind 3.4 has them natively; removing the manual definitions is a 1-line cleanup deferred to a polish pass); `for` field name in `Audience` interface (spec-mandated); `<code>` joined with `<br />` (spec-mandated); `text-foreground/80` vs `text-muted-foreground` inconsistency (cosmetic only, would touch unrelated files); header nav links missing `:focus-visible` (out of scope, lands in a polish pass with the rest of the workspace header).

## Task 15 review findings + resolutions (commits e19d035, 291204f)
- **Spec compliance:** ✅ Both files MATCH the plan exactly. 0 divergences.
- **Code quality:** 5 IMPORTSANT + 2 NIT findings, all addressed in `291204f`:
  1. **Form missing `noValidate`.** Browser's native email-format validation on `type="email"` would fire before zod, masking the Turkish error message. **Fix:** added `noValidate` to the `<form>`.
  2. **Error-to-input a11y gap.** Error `<p>` was visually adjacent but not programmatically linked; input had no `aria-invalid`. **Fix:** added `id` to each error `<p>`, `role="alert"` for dynamic announcement, `aria-invalid` and `aria-describedby` on each `Input`.
  3. **`setSubmitting(true)` then await pattern leaves button stuck if the async body throws.** Replaced with RHF's `formState.isSubmitting` which RHF manages atomically. Eliminates the need for `try/finally` in user code.
  4. **Double-submit via Enter key.** Same fix as #3 — RHF's `isSubmitting` is set synchronously by `handleSubmit` before invoking the handler, so it closes the race window.
  5. **Uncancelled 350 ms `setTimeout` on unmount.** Added `mountedRef` set to `false` in a `useEffect` cleanup, and guarded the `router.push` with `if (mountedRef.current)`.
  - NIT applied: `password: z.string().min(1, 'Parola gerekli')` (was zod's English default); password placeholder changed from `••••••••` to `Parola` (the bullets verbalize poorly in screen readers).
  - NIT-1 on `page.tsx` (page title lacks brand suffix) is a false positive: the root layout's `metadata.title.template = '%s · HukukOS'` is applied automatically by Next.js, so `title: 'Giriş'` renders as "Giriş · HukukOS" in tabs.
- **NITs deferred:** magic number `4rem` for header height in `min-h-[calc(100vh-4rem)]` (would be a global layout constant; deferred to a polish pass); ModeToggle inside the auth card (unusual UX; deferred — moves the design choice to a later review).

## Task 16 — Inline implementation deviation

Task 16 (`not-found.tsx`, 14 lines) was implemented inline rather than via the standard subagent dispatch. **Reason:** the spec is literal exact code, the file is 14 lines with no design judgment, and the subagent overhead (Sonnet implementer + Haiku spec review + Haiku code quality review) is disproportionate to the file size. Validation gate (typecheck + lint + tests) was run locally before commit. The standard subagent workflow is reserved for tasks where the value of fresh context and the value of independent review outweigh the cost (typically 3+ files, 100+ lines, or design judgment).

## Task 17 review findings + resolutions (commits c59c17b, 73f6334)
- **Spec compliance:** ✅ Both files essentially match the plan. Two deliberate deviations, both correct:
  1. `FileText` import removed from `sidebar.tsx` (the plan imports it but no item uses it; `noUnusedLocals: true` would have failed typecheck). Harmless, fixes a latent plan bug.
  2. `app-shell/index.ts` barrel exports only 3 of the 7 names the plan specifies (`Sidebar`, `ModeToggle`, `ThemeToggle`). The other 4 (`Topbar`, `UserMenu`, `SearchTrigger`, `Breadcrumb`) land in Task 18+ and don't exist yet. Exporting non-existent names would fail typecheck. A top-of-file comment documents the plan divergence and points at the plan file.
- **Code quality:** APPROVED with 1 IMPORTSANT + 10 NITs. Fixed in `73f6334`:
  1. **IMPORTSANT: `aria-current="page"` on the active nav Link.** Was only conveyed via `data-active` + visual classes. Screen readers and voice-control users benefit from the canonical ARIA pattern. Applied.
  2. NIT: added `aria-label="Yan menü"` to the inner `<nav>` (matching the aside label). Future-proofs against multiple nav landmarks. Applied.
  3. NIT: removed `data-mode={mode}` from the aside. ModeProvider already sets it on `<html>`; the aside's attribute was redundant and unused (no `[data-mode]` rules in globals.css). Applied.
  4. NIT: removed the now-unused `useMode` import. Applied.
  5. NIT: added `overflow-y-auto` to the nav. Applied (cheap, prevents silent clipping if item count grows).
  6. NIT: condensed the 8-line barrel comment to 2 lines. Applied.
  7. NIT: added a code comment explaining the active-state matcher's trailing-slash guard. Applied.
- **NITs deferred to later polish:** hardcoded version string `v0.2.0` (could read from `package.json` but spec is verbatim); `text-[10px]` arbitrary value (spec verbatim); `KeyRound` icon for "API Anahtarları" (spec verbatim; alternative would be `Key` or `KeySquare`); loose `href` typing (no central route registry — out of scope for this PR); root-href edge case in active matcher (no current item uses `/`, would be caught at the time of the change); Sidebar not yet consumed (lands in Task 19).

