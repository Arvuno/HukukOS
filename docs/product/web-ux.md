# HukukOS Web — UX & Design Spec

> Living document for the `apps/web` foundation. Owned by the web team.
> Spec: `docs/superpowers/specs/2026-06-05-hukukos-web-foundation-design.md`

## 1. Design system

### 1.1 Tokens

All tokens live as CSS variables in `src/app/globals.css` and are wired to
shadcn's `tailwind.config.ts`. HSL triplets; do not introduce new tokens
without updating both files.

- **Primary** (`--primary`): ink blue, `hsl(220 40% 28%)` light /
  `hsl(220 50% 70%)` dark.
- **Accent** (`--accent`): warm parchment, `hsl(40 60% 88%)` light /
  `hsl(40 35% 28%)` dark. Use sparingly.
- **Radius**: `--radius: 0.5rem` (slightly tighter than shadcn default).

### 1.2 Typography

| Role            | Family                | Variable          |
| --------------- | --------------------- | ----------------- |
| Display / body  | Source Serif 4        | `--font-serif`    |
| UI chrome       | Inter                 | `--font-sans`     |
| Mono / citation | JetBrains Mono        | `--font-mono`     |

Font CSS variables are emitted by `next/font/google` in `src/app/layout.tsx`.

### 1.3 Motion

- Durations: 120 / 200 / 320 ms. Never > 400 ms.
- Easings: `cubic-bezier(0.2, 0, 0, 1)` for reveals,
  `cubic-bezier(0.4, 0, 0.2, 1)` for state changes. Spring only for
  draggable surfaces.
- Use `framer-motion` for any orchestrated animation. Static components
  use Tailwind `transition-colors` etc.

### 1.4 Theming

`next-themes` with `attribute="class"`. The toggle is in the topbar. The
provider is in `src/app/providers.tsx`. New pages must use shadcn
semantic colors (e.g. `bg-card`, `text-foreground`) — never raw colors.

## 2. Page tree

```
app/
├── (marketing)/                  public
│   ├── page.tsx                  Landing
│   └── giris/page.tsx            Login placeholder
└── (app)/                        authenticated shell
    ├── layout.tsx                AppShell (sidebar + topbar)
    ├── pano/                     Dashboard
    ├── isler/                    Matters
    │   ├── page.tsx              List
    │   ├── yeni/                 Wizard
    │   └── [matterId]/           Workspace
    │       ├── page.tsx          Overview
    │       ├── akis/             Agent run timeline (full)
    │       ├── kaynaklar/        Source panel (full)
    │       ├── belge/[docId]/    Document preview
    │       └── disari-aktar/     Export
    ├── kaynak-yonetimi/          Legal sources admin
    ├── ayarlar/                  Settings
    └── api-anahtarlari/          MCP / API tokens
```

The `marketing-footer.tsx` and `marketing-header.tsx` files are the
public chrome; everything else uses the app shell.

## 3. App shell

`app/(app)/layout.tsx` renders `<Sidebar>` and `<Topbar>`. The sidebar
is fixed at 240px on `md+`, hidden on mobile (where a sheet will be
added in v0.3). The topbar is sticky and 56px tall.

`useBreadcrumbs()` derives crumbs from `usePathname()`. To add a new
route, append an entry to the `map` in
`src/components/app-shell/use-breadcrumbs.ts`.

## 4. Workspace layout

`app/(app)/isler/[matterId]/layout.tsx` defines the 3-column workspace
+ bottom timeline drawer.

Breakpoints:

- `≥ 1280px` — full 3-column + bottom timeline.
- `1024–1279px` — 3-column narrower; right panel slide-in (v0.3).
- `768–1023px` — left/right collapsed; active panel fills.
- `< 768px` — single column; panels become sheets (v0.3).

The matter workspace has its own `WorkspaceHeader` (matter title +
status + mode toggle). The global topbar continues to render above it
(search, user menu, theme toggle).

## 5. Mode toggle (citizen / lawyer)

`ModeProvider` is mounted in `src/app/providers.tsx`. The state is
persisted in `localStorage["hukukos.mode"]`. The hook is `useMode()`.

The toggle changes **five** things, all in sync:

1. **Wizard copy** — `lib/i18n/strings.ts` keyed by mode. Step 1
   title is `wizardStep1Citizen` vs `wizardStep1Lawyer`.
2. **Workspace density** — `data-density` on the workspace root.
   Tailwind utility classes (`text-base`/`text-sm`) respond to it.
3. **Template override visibility** — `<MatterNav>` shows a "Şablon"
   section only when `isLawyer`.
4. **Missing-info surface** — `<AgentPanel>` shows the
   "Hazırlamanız gerekenler" card (citizen) or the dense "Eksik bilgi"
   list (lawyer).
5. **Disclaimer copy** — Citizen gets a sticky footer band;
   lawyer gets a tooltip.

To add a new mode-driven string, extend `ModeStrings` in
`lib/i18n/types.ts` and provide both `citizen` and `lawyer` values.

## 6. State system

Every list and detail page mounts one of:

- `<EmptyState>` — when `data.length === 0`.
- `<LoadingSkeleton shape="list|detail|workspace|timeline" />` — when
  the query is loading.
- `<ErrorState>` — when the query errored; supports `onRetry`.
- `<SuccessState>` — after a successful mutation (wizard submit, export).

These live in `src/components/states/`. Don't add a page without these.

## 7. Mock API

`NEXT_PUBLIC_USE_MOCKS=true` enables the MSW worker in the browser.
`false` (or unset in production) bypasses it.

Fixtures live in `src/mocks/fixtures/` and mirror the OpenAPI shape of
`apps/api`. Adding a new endpoint:

1. Add the Zod schema in `lib/api/schemas/`.
2. Add a typed wrapper in `lib/api/`.
3. Add a TanStack Query hook in `lib/hooks/`.
4. Add a fixture and an MSW handler in `src/mocks/`.

The scripted agent run is in `src/mocks/state.ts`; it advances every
1.4 s. To reset, call `resetRuns()` from the dev console.

## 8. Adding a page

1. Create the route file under `app/(app)/...` or `app/(marketing)/...`.
2. Add a breadcrumb entry in `use-breadcrumbs.ts`.
3. Use shadcn primitives; do not write custom buttons / cards.
4. Wrap the page in the four state components (loading / error /
   empty / success) where data is involved.
5. Commit with `feat(web): <page name>`.

## 9. Testing

- `pnpm --filter @hukukos/web test` — Vitest unit tests.
- Coverage today: `ModeToggle`, `WizardStep`, `TimelineStep`,
  `CitationCard`, schemas, typed client. 20 tests across 6 files.
- Add tests for new primitives and Zod schemas in the same PR.

## 10. Disclaimer (UI text)

The current disclaimer strings are in `lib/i18n/strings.ts`. Update
both `citizen` and `lawyer` values when adjusting wording. Do not
hardcode legal language in components.
