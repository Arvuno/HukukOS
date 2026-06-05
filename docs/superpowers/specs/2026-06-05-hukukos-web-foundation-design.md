# HukukOS Web Foundation — Design Spec

**Status:** Draft for review
**Date:** 2026-06-05
**App:** `apps/web`
**Target version:** `@hukukos/web` `0.2.0` (breaking — replaces Vite scaffold)

---

## 1. Context

`apps/web` today is a Vite + React Router + TanStack Query scaffold with
four placeholder pages (Landing, Dashboard, Draft, Templates) and a tiny
`@hukukos/ui` package (Button, Card, Badge, DraftNotice). It runs, but
it is not a foundation the rest of HukukOS can build on:

- The brief calls for a polished, premium web app: 13 pages, a 3-column
  matter workspace, an agent timeline, citation sidebar, document
  preview, and a citizen/lawyer mode toggle. None of this exists.
- The four placeholder pages do not represent the real flows. The
  routing model is wrong (React Router vs App Router), the styling
  system is wrong (custom Tailwind only vs shadcn/ui), and there is no
  motion system.
- `apps/api` is largely complete: OpenAPI, routes for matters,
  documents, agent runs, sources, templates, settings, MCP tokens, and
  a healthy `apps/web` must consume that contract typed-first.
- There is no mock API, no typed client, no empty/loading/error state
  system, no responsive treatment, and no product documentation.

This spec defines the web foundation: a Next.js 15 App Router app
with shadcn/ui, Framer Motion, MSW-backed mocks, and a vertical slice
that takes a user from Landing → Workspace on real flows. All 13
pages from the brief are reachable, with the workspace flow built to
production polish and the rest shipped as first-class placeholders
backed by real components.

## 2. Goals & Non-Goals

### Goals (v0.2)

1. **Replace the Vite app.** `apps/web` becomes Next.js 15 App Router.
   The `package.json` name `@hukukos/web` is preserved. The 4 placeholder
   pages are deleted. `vite`, `react-router-dom`, and Vite-only deps
   are removed.
2. **Premium visual direction.** Legal-trust palette (deep ink blue
   primary, warm parchment accent, neutral surfaces), serif display +
   body typography (Source Serif 4), Inter for UI chrome, JetBrains
   Mono for citations and IDs. Light and dark mode. Restrained motion
   (≤400ms, no bouncing logos, no spinner-on-blank-page).
3. **13 pages, all reachable.** Landing, Login placeholder, Dashboard,
   Matters list, New Matter wizard, Matter workspace (overview tab),
   Agent run timeline (full), Source/citation panel (full), Document
   preview, Export screen, Legal sources admin, Settings, MCP/API
   tokens. The vertical slice (Landing → Login → Dashboard → Matters
   list → New Matter wizard → Matter workspace) is built to production
   polish. The other 6 pages are first-class placeholders: same shell,
   same design language, real content (not "TODO" or "Coming soon"),
   but the flows behind them are not implemented.
4. **App shell + navigation.** Persistent app shell with collapsible
   left sidebar, top bar with search, mode toggle, and user menu. The
   matter workspace is a 3-column layout: left = matter nav, center =
   active panel, right = agent / citation / missing-info panel. A
   collapsible bottom timeline drawer lives in the workspace.
5. **Citizen / Lawyer mode.** A real toggle in the topbar, persisted
   to `localStorage`, that changes the wizard language, the workspace
   density, the template-override visibility, the "what you need to
   prepare" surface, and the disclaimer copy. The toggle is always
   visible so the user can flip back and forth.
6. **Mock API mode + typed client.** MSW (Mock Service Worker)
   intercepts browser requests when `NEXT_PUBLIC_USE_MOCKS !== "false"`.
   A typed Zod-validated client in `apps/web/lib/api/` exposes
   per-resource methods (`matters.list()`, `agentRuns.get(id)`, ...).
   Fixtures mirror the real `apps/api` OpenAPI shape with 2–4 realistic
   rows per resource. Swapping mock → real is a single env var.
7. **Required state system.** Every list and detail page has explicit
   empty, loading, error, success, and skeleton states. Loading uses
   content-shaped skeletons (not generic spinners). Errors surface
   the error code, plain-language explanation, retry, and support link.
8. **Responsive.** All 13 pages work down to 360px wide. The workspace
   3-column layout collapses to single column < 1024px (right panel
   becomes a bottom sheet; timeline becomes a full-width tab).
9. **Component primitives from shadcn/ui.** Installed into
   `apps/web/components/ui/`. shadcn is **not** added to the shared
   `@hukukos/ui` package — that package keeps its existing exports for
   other surfaces but is not imported by `apps/web` going forward.
10. **Tested at the primitive level.** Vitest unit tests for: Timeline,
    Wizard step component, CitationSidebar, ModeToggle. No E2E.
11. **Documented.** `docs/product/web-ux.md` captures the design system,
    the page tree, the mode toggle behavior, the workspace layout, the
    state conventions, and how to add a page.

### Non-Goals (v0.2)

- Real authentication. The login page accepts any input and routes to
  the dashboard. No session, no cookie, no real user identity.
- Real-time collaboration (presence, multi-user editing).
- Server-side persistence. The wizard draft persists to `localStorage`
  only. Theme and mode persist to `localStorage`. No DB writes.
- LLM-backed features in the web app. The agent timeline is driven by
  the mock scripted sequence; no real agent calls.
- Storybook / isolated component gallery. Components live in
  `apps/web/components/` and are reviewed in the running app.
- Internationalization. UI is Turkish-only. Strings are centralized in
  `apps/web/lib/i18n/strings.ts` so i18n can be added later without a
  rewrite.
- The other 6 placeholder pages (Agent run detail, Source panel
  standalone, Export, Legal sources admin, Settings, MCP tokens) are
  not built to production polish. They are first-class shells only.

## 3. Tech Stack

| Concern        | Choice                                                                 |
| -------------- | ---------------------------------------------------------------------- |
| Framework      | Next.js 15 (App Router, React 19, Server Actions optional but unused)  |
| Language       | TypeScript 5.7 strict                                                   |
| Styling        | Tailwind 3.4 (3 preferred for monorepo consistency; 4 only if shadcn CLI requires) |
| Components     | shadcn/ui (New York style, neutral base, CSS variables)               |
| Motion         | Framer Motion                                                          |
| Icons          | lucide-react                                                           |
| Server state   | TanStack Query 5                                                       |
| Mock API       | MSW (Mock Service Worker) v2                                           |
| Schema         | Zod                                                                    |
| Theme          | next-themes                                                            |
| Tests          | Vitest + Testing Library                                               |
| Lint / format  | ESLint 9 (flat config, monorepo root), Prettier 3 (monorepo root)      |

Tailwind version decision: pin to 3.4 in this foundation to match the
rest of the monorepo (packages/ui, packages/templates). Tailwind 4
upgrade is a separate decision tracked elsewhere.

## 4. Theming

### Palette

- **Primary (ink blue)**: `oklch(35% 0.06 250)` — anchors brand. Used
  for primary buttons, active nav, citation high-confidence pill,
  focus rings.
- **Accent (parchment)**: `oklch(92% 0.02 80)` — used sparingly for
  callouts, "what you need to prepare" surfaces, and the
  citizen-mode CTA halo.
- **Neutral surfaces**: light = `oklch(98.5% 0.005 80)`, dark =
  `oklch(16% 0.01 250)`. Slightly warm in light, slightly cool in dark.
- **Foreground**: light = `oklch(18% 0.01 250)`, dark = `oklch(94% 0.01 80)`.
- **Borders / dividers**: `oklch(90% 0.005 80)` light,
  `oklch(24% 0.01 250)` dark. Hairline 1px.
- **Status**: destructive = `oklch(55% 0.18 25)`, success =
  `oklch(60% 0.13 150)`, warning = `oklch(75% 0.13 80)`,
  info = `oklch(60% 0.10 230)`.

### Typography

- **Display / body serif**: Source Serif 4 (Google Fonts) — petitions
  read as legal documents, not blog posts.
- **UI chrome sans**: Inter (Google Fonts) — topbar, sidebar, buttons.
- **Mono**: JetBrains Mono (Google Fonts) — citation IDs, statute
  numbers, code-like content.
- **Scale**: 12, 14, 16, 18, 20, 24, 30, 36, 48. Line-height 1.5 body,
  1.2 display.

### Motion

- **Durations**: 120ms (micro: hover, focus), 200ms (UI: drawer, popover),
  320ms (panel: route transitions, sidebar reveal). No duration > 400ms.
- **Easings**: `cubic-bezier(0.2, 0, 0, 1)` for reveals,
  `cubic-bezier(0.4, 0, 0.2, 1)` for state changes. Spring only for
  draggable surfaces (timeline drawer drag handle).

### Theme provider

- `next-themes` with `attribute="class"`. `defaultTheme="system"`.
- The toggle is in the topbar (sun/moon icon). Persisted automatically
  by `next-themes` to `localStorage`.
- No flash-of-unstyled-content: `suppressHydrationWarning` on `<html>`
  and the `next-themes` script runs before paint.

## 5. App Shell

### Routes (App Router)

```
app/
├── layout.tsx                     # root: html, fonts, providers, MSW bootstrap
├── (marketing)/
│   ├── layout.tsx                 # public header + footer
│   ├── page.tsx                   # Landing
│   └── giris/page.tsx             # Login (placeholder)
└── (app)/
    ├── layout.tsx                 # AppShell: sidebar + topbar
    ├── pano/page.tsx              # Dashboard
    ├── isler/
    │   ├── page.tsx               # Matters list
    │   ├── yeni/page.tsx          # New Matter wizard
    │   └── [matterId]/
    │       ├── layout.tsx         # 3-column workspace
    │       ├── page.tsx           # Workspace overview (default tab)
    │       ├── akis/page.tsx      # Agent run timeline (full page)
    │       ├── kaynaklar/page.tsx # Source/citation panel (full page)
    │       ├── belge/[docId]/page.tsx
    │       └── disari-aktar/page.tsx
    ├── kaynak-yonetimi/page.tsx
    ├── ayarlar/page.tsx
    └── api-anahtarlari/page.tsx
```

### Top-level providers (`app/providers.tsx`)

Stacked: `ThemeProvider` → `QueryClientProvider` → `MSWProvider` (client
component that awaits worker readiness before rendering children in
mock mode; renders children immediately in real mode).

### App shell layout (`app/(app)/layout.tsx`)

```
┌────────────────────────────────────────────────────────┐
│ Topbar (56px)                                          │
│  · logo (collapses to mark on small screens)           │
│  · search (cmd-k) — placeholder, no real search v0.2   │
│  · mode toggle (Vatandaş / Avukat)                     │
│  · theme toggle                                        │
│  · user menu (avatar, dropdown — placeholder)          │
├──────┬─────────────────────────────────────────────────┤
│      │                                                 │
│ Side │  Content                                        │
│ bar  │                                                 │
│ 240  │                                                 │
│ 64   │                                                 │
│      │                                                 │
└──────┴─────────────────────────────────────────────────┘
```

- Sidebar collapses to icon rail at 64px wide, triggered by a chevron
  toggle and remembered in `localStorage`.
- On screens < 768px, the sidebar becomes a sheet (slide from left,
  trigger in topbar).
- Sidebar shows: Pano, İşler, Kaynak Yönetimi, Ayarlar, API Anahtarları.
  When inside a matter, a second nav appears at the top of the sidebar
  with matter sections.

### Matter workspace layout (`app/(app)/isler/[matterId]/layout.tsx`)

```
┌──────────────────────────────────────────────────────────────────────┐
│ Topbar (matter-scoped): matter title · status badge · mode toggle    │
├────────────┬─────────────────────────────────────────┬───────────────┤
│ Matter nav │ Active panel                            │ Agent panel   │
│ (240px)    │ (flex-1)                                │ (320px)       │
│            │                                         │               │
│ Sections   │                                         │ Next step     │
│ Facts      │                                         │ Missing info  │
│ Documents  │                                         │ Confidence    │
│ Drafts     │                                         │ Jump-to-src   │
│            │                                         │               │
├────────────┴─────────────────────────────────────────┴───────────────┤
│ Timeline drawer (bottom, collapsible). 44px peek / 140px expanded.  │
└──────────────────────────────────────────────────────────────────────┘
```

Breakpoints:

- ≥ 1280px: 3 columns + bottom timeline.
- 1024–1279px: 3 columns narrower; right panel becomes a slide-in
  drawer triggered by a button in the active panel header.
- 768–1023px: left and right panels collapse into the topbar as
  drawer triggers; the active panel fills the viewport; the timeline
  is a tab in the active panel.
- < 768px: single column, no persistent nav. Sidebar and agent panel
  become full-screen sheets triggered from the topbar.

## 6. Citizen / Lawyer Mode

A `ModeProvider` in `app/providers.tsx` reads/writes `localStorage`
key `hukukos.mode` (`"citizen" | "lawyer"`, default `"citizen"`).
A `useMode()` hook returns `{ mode, setMode, toggle }`.

The toggle changes **five** things, all consistently:

1. **Wizard language and copy** (`lib/i18n/strings.ts` keyed by mode):
   - Citizen: "Ne yapmak istiyorsunuz?" / "Davacı siz misiniz?" / "Karşı taraf kim?"
   - Lawyer: "Dava türü" / "Müvekkil rolü" / "Muhatap taraf bilgileri"
2. **Workspace density** (CSS classes on the workspace root):
   - Citizen: `data-density="comfortable"` — generous padding, large
     headings, big primary CTA.
   - Lawyer: `data-density="compact"` — table-first, smaller type
     (14px base vs 16px), inline confidence pills, no decorative
     illustrations.
3. **Template override visibility**:
   - Citizen: hidden. The user sees "taslak oluşturuluyor" and waits.
   - Lawyer: visible. The matter nav shows "Şablon" → list of template
     variants with "Bu şablonu kullan" and "Farkı gör" (diff against
     current) buttons.
4. **"What you need to prepare" surface**:
   - Citizen: dedicated card in the right rail, prominent, with a
     checklist of documents and a "Karşıla" / "Yükle" CTA per item.
   - Lawyer: collapsed into the matter nav under "Eksik bilgi" with a
     count badge.
5. **Disclaimer copy**:
   - Citizen: prominent. "Bu taslak hukuki tavsiye değildir. Bir
     avukata danışın." in a sticky footer band.
   - Lawyer: shorter, in the document preview toolbar tooltip.

The toggle is always visible in the topbar. Animating between modes
flips the density and copy with a 200ms cross-fade.

## 7. Mock API Contract

### Enable

`NEXT_PUBLIC_USE_MOCKS` (default `true` in dev, `false` in production
builds via `.env.production`). The MSW worker is registered in a
client-only `MSWProvider` that awaits `worker.start()` before
rendering children when mocks are enabled.

### Endpoints (matches `apps/api` OpenAPI shape)

| Method | Path                              | Notes                                |
| ------ | --------------------------------- | ------------------------------------ |
| GET    | `/health`                         | `{ status, version, uptime }`       |
| GET    | `/matters`                        | `Matter[]` — 3–4 fixtures            |
| POST   | `/matters`                        | Creates from wizard; returns `Matter`|
| GET    | `/matters/:id`                    | Full matter with facts/sections      |
| GET    | `/matters/:id/agent-runs`         | 1–2 runs per matter                  |
| GET    | `/agent-runs/:id`                 | Steps[]; polled every 2s while active|
| POST   | `/agent-runs/:id/advance`         | `{ stepId, action }` → next state    |
| GET    | `/matters/:id/citations`          | Grouped by source                    |
| GET    | `/matters/:id/documents`          | 1–3 draft revisions                  |
| GET    | `/documents/:id`                  | Rendered HTML + marginalia           |
| POST   | `/documents/:id/export`           | `{ url, format, expiresAt }`         |
| GET    | `/sources`                        | 5–6 legal sources                    |
| GET    | `/sources/:id`                    | Source + `lastSyncAt`                |
| GET    | `/templates`                      | Mirrors `packages/templates` registry|
| GET    | `/settings`                       | User settings                        |
| PATCH  | `/settings`                       | Update                               |
| GET    | `/mcp-tokens`                     | `McpToken[]`                         |
| POST   | `/mcp-tokens`                     | Create                               |
| DELETE | `/mcp-tokens/:id`                 | Revoke                               |

### Fixture realism

- 4 matters: one `draft`, one `in_review`, one `ready_to_file`,
  one `filed`. Turkish legal subject matter (e.g. "İş akdi feshi",
  "Kira sözleşmesi tahliye", "Tüketici şikayeti", "İdari itiraz").
- 1 agent run per matter with 8–10 steps transitioning
  `pending → running → complete` over ~12s. The MSW handler advances
  the state machine in-memory on a timer.
- Citations cite real-feeling Turkish statutes (`6098 sayılı TBK
  m.417`, `6502 sayılı TKHK m.11`) with excerpt snippets.
- 5–6 sources across mevzuat, içtihat, içtihat birleştirme kararları.

### Typed client

`apps/web/lib/api/client.ts`:

```ts
export const api = {
  matters: {
    list: () => request(MatterListSchema, "GET", "/matters"),
    get: (id: string) => request(MatterSchema, "GET", `/matters/${id}`),
    create: (input: MatterCreate) =>
      request(MatterSchema, "POST", "/matters", MatterCreateSchema.parse(input)),
  },
  agentRuns: {
    get: (id: string) => request(AgentRunSchema, "GET", `/agent-runs/${id}`),
    advance: (id: string, body: AdvanceInput) =>
      request(AgentRunSchema, "POST", `/agent-runs/${id}/advance`, AdvanceInputSchema.parse(body)),
  },
  // ...citations, documents, sources, templates, settings, mcpTokens
};
```

All responses parse through Zod. The MSW handlers and the future real
API both serve the same Zod schemas, so the client is the contract.

## 8. Components

### Primitives (shadcn/ui, `apps/web/components/ui/`)

`button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `select`,
`separator`, `sheet`, `sidebar`, `skeleton`, `sonner` (toast), `switch`,
`table`, `tabs`, `textarea`, `tooltip`, `badge`, `avatar`, `scroll-area`,
`popover`, `progress`, `command` (cmd-k), `accordion`, `breadcrumb`.

### App-specific (`apps/web/components/`)

- `app-shell/` — `Topbar`, `Sidebar`, `UserMenu`, `SearchTrigger`,
  `ModeToggle`, `ThemeToggle`, `Breadcrumb`.
- `workspace/` — `MatterNav`, `AgentPanel`, `TimelineDrawer`,
  `WorkspaceHeader`.
- `timeline/` — `TimelineStep`, `TimelineStepList`, `StepStatusIcon`,
  `StepTypeIcon`.
- `citations/` — `CitationSidebar`, `CitationGroup`, `CitationCard`,
  `ConfidencePill`.
- `document/` — `DocumentPreview`, `DocumentMarginalia`, `CitationChip`.
- `wizard/` — `WizardShell`, `WizardStep`, `WizardNav`, `WizardSummary`.
- `landing/` — `Hero`, `FeatureGrid`, `AudienceSection`, `MCPInfraSection`,
  `SourceGroundedSection`, `SafetySection`, `LandingCTA`.
- `states/` — `EmptyState`, `LoadingSkeleton`, `ErrorState`, `SuccessState`.

### Empty / Loading / Error

A `states/` module exposes four components. Every list and detail page
mounts the appropriate one when the query is `isLoading` / `isError` /
`data.length === 0` / after a successful mutation.

- `EmptyState({ icon, title, description, cta })` — inline SVG icon,
  one-sentence explanation, one CTA. No emoji. No "no data" with no
  path forward.
- `LoadingSkeleton({ shape })` — `shape` is one of `list | detail |
  workspace | timeline`; the component renders a content-shaped skeleton
  with the same outline as the real page.
- `ErrorState({ code, message, onRetry })` — error code in mono,
  plain-language explanation, retry button, support link.
- `SuccessState({ title, description, cta })` — used after wizard
  submission, export completion, MCP token creation.

## 9. Phasing (9 phases, each with a validation step)

| # | Phase                                                                                              | Demo-able milestone                                  |
| - | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1 | Scaffold Next.js 15; configure tsconfig, eslint, prettier; install shadcn; wire design tokens; theme provider; fonts; remove Vite-only deps; build empty app shell with sidebar + topbar; mode toggle skeleton | `pnpm --filter @hukukos/web dev` shows shell          |
| 2 | Typed API client + Zod schemas + MSW worker + health check + smoke landing page ("HukukOS yükleniyor…") | `GET /health` from inside the app returns mocked OK  |
| 3 | Landing page (real content per brief) + Login placeholder                                          | Marketing surface complete                            |
| 4 | App shell inside `(app)` group; Dashboard; Matters list (read from mock)                           | Navigation and lists work                            |
| 5 | New Matter wizard: 4 steps, citizen/lawyer variants, localStorage draft, submit → mock create       | End-to-end matter creation                            |
| 6 | Matter workspace shell: 3-column layout, matter nav, overview tab, mode-aware density              | Workspace skeleton ready                              |
| 7 | Agent timeline component + scripted mock run + polling                                             | Timeline animates on load                             |
| 8 | Citations sidebar + document preview with inline citation chips + scroll sync; full agent-run page, source panel, export, sources admin, settings, MCP tokens pages (first-class placeholders) | All 13 pages reachable                                |
| 9 | Vitest unit tests (Timeline, WizardStep, CitationSidebar, ModeToggle); `docs/product/web-ux.md`    | Foundation shippable                                  |

Validation per phase: `pnpm --filter @hukukos/web typecheck && pnpm --filter @hukukos/web lint && pnpm --filter @hukukos/web build`, plus a manual visual check of the affected pages in the running app.

## 10. Quality Gates (final, before declaring done)

- `pnpm typecheck` — green
- `pnpm lint` — green
- `pnpm test` — green (Vitest unit tests on Timeline, WizardStep,
  CitationSidebar, ModeToggle)
- `pnpm build` — green
- `pnpm dev` — visual check of all 13 pages at 360px, 768px, 1280px,
  1920px
- `NEXT_PUBLIC_USE_MOCKS=true` — full vertical slice works end-to-end
- `NEXT_PUBLIC_USE_MOCKS=false` — app still renders shell + landing
  + login (no crash from missing real API)
- `docs/product/web-ux.md` exists and covers the design system, page
  tree, mode behavior, workspace layout, state conventions, and the
  "add a page" guide

## 11. Risks

- **Tailwind 3 vs 4 mismatch.** Pinned to 3.4 here to match the rest
  of the monorepo. If shadcn CLI requires Tailwind 4 in a future
  version, this is a separate migration.
- **MSW + Next.js App Router compatibility.** MSW v2 works with the
  App Router via a client component provider that awaits
  `worker.start()` before rendering children. Documented in
  `docs/product/web-ux.md`. We will not use MSW for server components
  in this foundation.
- **shadcn copy-in model.** shadcn components live in
  `apps/web/components/ui/`. If the user later wants to add more
  shadcn primitives, the team runs the shadcn CLI per app — there is
  no central registry across the monorepo.
- **Source Serif 4 font load.** Loaded from Google Fonts via
  `next/font/google`. No FOUT in production because Next.js handles
  font CSS. First-paint may be delayed in low-bandwidth conditions;
  the system serif fallback (`Georgia`) is the explicit fallback.
- **Responsive collapse of the workspace.** The 3-column → single-
  column transformation must be tested in browser devtools. The
  components use Tailwind breakpoints consistently (`md`, `lg`,
  `xl`, `2xl`).

## 12. Out of Scope (explicit)

- Real authentication, real sessions, real cookies.
- Real-time presence, multi-user editing, comments.
- Server-side persistence. All "persistence" is `localStorage`.
- LLM calls. The agent timeline is driven by a scripted mock.
- Storybook.
- i18n / English UI.
- Production polish on the 6 placeholder pages.

---

**Next step:** user review of this spec. On approval, transition to
`superpowers:writing-plans` to produce the implementation plan.
