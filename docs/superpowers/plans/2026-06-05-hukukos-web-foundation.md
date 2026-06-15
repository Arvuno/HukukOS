# HukukOS Web Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Vite + React Router scaffold in `apps/web` with a Next.js 15 App Router foundation — shadcn/ui, Framer Motion, MSW-backed typed client, a vertical slice (Landing → Login → Dashboard → Matters list → New Matter wizard → Matter workspace) shipped to production polish, the remaining 6 pages reachable as first-class placeholders, citizen/lawyer mode toggle, premium design tokens, and `docs/product/web-ux.md`.

**Architecture:** Next.js 15 App Router with route groups: `(marketing)` for public pages, `(app)` for the authenticated shell. The shell is a persistent left sidebar + topbar. The matter workspace is a 3-column layout (matter nav / active panel / agent panel) with a collapsible bottom timeline drawer. State: TanStack Query for server state, MSW (browser-only) for mocked API, Zod for typed schemas, localStorage for theme + mode + wizard drafts. Mode (citizen/lawyer) is a real provider that changes wizard copy, workspace density, template override visibility, missing-info surface, and disclaimer copy.

**Tech Stack:** Next.js 15, React 19, TypeScript 5.7 strict, Tailwind 3.4, shadcn/ui (New York, neutral), Framer Motion 11, lucide-react, TanStack Query 5, MSW v2, Zod 3, next-themes, Vitest 2 + Testing Library, ESLint 9, Prettier 3.

**Spec:** `docs/superpowers/specs/2026-06-05-hukukos-web-foundation-design.md`

---

## Tech Decisions (locked)

| Decision | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 App Router** | Brief requirement; replaces Vite |
| Tailwind | **3.4** (not 4) | Match monorepo; `@hukukos/ui` is on 3.4 |
| shadcn | **New York + neutral** + CSS variables | Premium feel, legal-trust palette |
| shadcn location | **`apps/web/components/ui/`** only | Not added to `@hukukos/ui` package |
| Mock API | **MSW v2**, browser worker only | Recommended option; swappable via env var |
| Typed client | **Hand-written Zod wrappers** | Keep foundation lean; generated types come later |
| Persistence | **localStorage** for theme/mode/wizard drafts | Spec §2 non-goal: no server persistence |
| Mode storage | `localStorage["hukukos.mode"]` = `"citizen" \| "lawyer"`, default `"citizen"` | Spec §6 |
| Auth | **None** — login placeholder accepts any input, routes to dashboard | Spec §2 non-goal |
| Motion | **Framer Motion**, ≤400ms durations, no bouncy entries | Spec §4 |
| i18n | **Turkish only**, strings centralized in `lib/i18n/strings.ts` | Spec §2 non-goal: no i18n |
| Tests | **Vitest + Testing Library** for Timeline, WizardStep, CitationSidebar, ModeToggle only | Spec §2; no E2E |
| Documents | **`docs/product/web-ux.md`** | Brief requirement |

---

## File Structure (final)

All paths under `apps/web/` unless noted. **Bold** = created, ~~strikethrough~~ = deleted.

```
apps/web/
├── package.json                              MODIFY (replace Vite deps with Next)
├── tsconfig.json                             MODIFY
├── next.config.ts                            CREATE
├── tailwind.config.ts                        CREATE (replace vite tailwind)
├── postcss.config.mjs                        CREATE
├── eslint.config.mjs                         CREATE (delegate to monorepo)
├── .env.example                              MODIFY
├── public/favicon.svg                        KEEP
├── src/
│   ├── app/
│   │   ├── layout.tsx                        CREATE — root
│   │   ├── providers.tsx                     CREATE — theme + query + MSW
│   │   ├── globals.css                       CREATE — Tailwind base + tokens
│   │   ├── not-found.tsx                     CREATE
│   │   ├── ~~App.tsx~~                       DELETE
│   │   ├── ~~main.tsx~~                      DELETE
│   │   ├── ~~lib/api.ts~~                    DELETE (replaced by lib/api/*)
│   │   ├── ~~pages/~~                        DELETE (replaced by App Router)
│   │   ├── ~~styles.css~~                    DELETE
│   │   ├── (marketing)/
│   │   │   ├── layout.tsx                    CREATE
│   │   │   ├── marketing-header.tsx          CREATE
│   │   │   ├── marketing-footer.tsx          CREATE
│   │   │   ├── page.tsx                      CREATE — Landing
│   │   │   └── giris/
│   │   │       └── page.tsx                  CREATE — Login placeholder
│   │   └── (app)/
│   │       ├── layout.tsx                    CREATE — AppShell
│   │       ├── pano/page.tsx                 CREATE — Dashboard
│   │       ├── isler/
│   │       │   ├── page.tsx                  CREATE — Matters list
│   │       │   ├── yeni/page.tsx             CREATE — New Matter wizard
│   │       │   └── [matterId]/
│   │       │       ├── layout.tsx            CREATE — 3-column workspace
│   │       │       ├── page.tsx              CREATE — Workspace overview
│   │       │       ├── akis/page.tsx         CREATE — Agent run timeline
│   │       │       ├── kaynaklar/page.tsx    CREATE — Source/citation panel
│   │       │       ├── belge/[docId]/page.tsx CREATE — Document preview
│   │       │       └── disari-aktar/page.tsx CREATE — Export screen
│   │       ├── kaynak-yonetimi/page.tsx      CREATE — placeholder
│   │       ├── ayarlar/page.tsx              CREATE — placeholder
│   │       └── api-anahtarlari/page.tsx      CREATE — placeholder
│   ├── components/
│   │   ├── ui/                               CREATE (shadcn CLI)
│   │   ├── app-shell/
│   │   │   ├── topbar.tsx
│   │   │   ├── sidebar.tsx
│   │   │   ├── user-menu.tsx
│   │   │   ├── search-trigger.tsx
│   │   │   ├── theme-toggle.tsx
│   │   │   ├── mode-toggle.tsx
│   │   │   ├── breadcrumb.tsx
│   │   │   └── index.ts
│   │   ├── workspace/
│   │   │   ├── matter-nav.tsx
│   │   │   ├── agent-panel.tsx
│   │   │   ├── timeline-drawer.tsx
│   │   │   ├── workspace-header.tsx
│   │   │   └── index.ts
│   │   ├── timeline/
│   │   │   ├── timeline-step.tsx
│   │   │   ├── timeline-step-list.tsx
│   │   │   ├── step-status-icon.tsx
│   │   │   ├── step-type-icon.tsx
│   │   │   └── index.ts
│   │   ├── citations/
│   │   │   ├── citation-sidebar.tsx
│   │   │   ├── citation-group.tsx
│   │   │   ├── citation-card.tsx
│   │   │   ├── confidence-pill.tsx
│   │   │   └── index.ts
│   │   ├── document/
│   │   │   ├── document-preview.tsx
│   │   │   ├── document-marginalia.tsx
│   │   │   ├── citation-chip.tsx
│   │   │   └── index.ts
│   │   ├── wizard/
│   │   │   ├── wizard-shell.tsx
│   │   │   ├── wizard-step.tsx
│   │   │   ├── wizard-nav.tsx
│   │   │   ├── wizard-summary.tsx
│   │   │   └── index.ts
│   │   ├── landing/
│   │   │   ├── hero.tsx
│   │   │   ├── feature-grid.tsx
│   │   │   ├── audience-section.tsx
│   │   │   ├── mcp-infra-section.tsx
│   │   │   ├── source-grounded-section.tsx
│   │   │   ├── safety-section.tsx
│   │   │   ├── landing-cta.tsx
│   │   │   └── index.ts
│   │   └── states/
│   │       ├── empty-state.tsx
│   │       ├── loading-skeleton.tsx
│   │       ├── error-state.tsx
│   │       ├── success-state.tsx
│   │       └── index.ts
│   ├── lib/
│   │   ├── utils.ts                          CREATE — cn() helper
│   │   ├── i18n/
│   │   │   ├── strings.ts                    CREATE
│   │   │   └── types.ts                      CREATE
│   │   ├── mode/
│   │   │   ├── mode-provider.tsx             CREATE
│   │   │   ├── use-mode.ts                   CREATE
│   │   │   └── index.ts
│   │   ├── api/
│   │   │   ├── client.ts                     CREATE — base request() + Zod parse
│   │   │   ├── health.ts                     CREATE
│   │   │   ├── matters.ts                    CREATE
│   │   │   ├── agent-runs.ts                 CREATE
│   │   │   ├── citations.ts                  CREATE
│   │   │   ├── documents.ts                  CREATE
│   │   │   ├── sources.ts                    CREATE
│   │   │   ├── templates.ts                  CREATE
│   │   │   ├── settings.ts                   CREATE
│   │   │   ├── mcp-tokens.ts                 CREATE
│   │   │   ├── schemas/                      CREATE
│   │   │   │   ├── common.ts
│   │   │   │   ├── matter.ts
│   │   │   │   ├── agent-run.ts
│   │   │   │   ├── citation.ts
│   │   │   │   ├── document.ts
│   │   │   │   ├── source.ts
│   │   │   │   ├── template.ts
│   │   │   │   ├── setting.ts
│   │   │   │   ├── mcp-token.ts
│   │   │   │   └── index.ts
│   │   │   └── index.ts
│   │   └── hooks/
│   │       ├── use-matters.ts
│   │       ├── use-agent-run.ts
│   │       ├── use-citations.ts
│   │       ├── use-document.ts
│   │       └── index.ts
│   ├── mocks/
│   │   ├── browser.ts                        CREATE
│   │   ├── node.ts                           CREATE (for vitest)
│   │   ├── handlers.ts                       CREATE
│   │   ├── state.ts                          CREATE — in-memory state for the scripted run
│   │   ├── provider.tsx                      CREATE — client component
│   │   └── fixtures/
│   │       ├── matters.ts
│   │       ├── agent-runs.ts
│   │       ├── citations.ts
│   │       ├── documents.ts
│   │       ├── sources.ts
│   │       ├── templates.ts
│   │       ├── settings.ts
│   │       ├── mcp-tokens.ts
│   │       └── index.ts
│   └── test/
│       ├── setup.ts
│       ├── components/
│       │   ├── timeline-step.test.tsx
│       │   ├── wizard-step.test.tsx
│       │   ├── citation-sidebar.test.tsx
│       │   └── mode-toggle.test.tsx
│       └── api/
│           ├── client.test.ts
│           └── schemas.test.ts
└── vitest.config.ts                          CREATE
~~index.html~~                                DELETE
~~vite.config.ts~~                            DELETE
~~tsconfig.tsbuildinfo~~                      DELETE
~~dist/~~                                     DELETE
```

**Workspace scaffolding created by shadcn CLI** (run once in Task 4): `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `sonner`, `switch`, `table`, `tabs`, `textarea`, `tooltip`, `badge`, `avatar`, `scroll-area`, `popover`, `progress`, `command`, `accordion`, `breadcrumb`.

---

## Phase Index

| Phase | Title | Tasks | Demo-able |
|------:|-------|------:|-----------|
| 1 | Scaffold & theme | 1–6 | Empty shell with theme + mode toggle |
| 2 | API client, schemas, MSW, health | 7–12 | `/health` returns mocked OK |
| 3 | Landing + Login placeholder | 13–16 | Marketing surface complete |
| 4 | App shell, Dashboard, Matters list | 17–22 | Navigation and lists work |
| 5 | New Matter wizard | 23–28 | End-to-end matter creation |
| 6 | Matter workspace shell | 29–33 | Workspace skeleton |
| 7 | Agent timeline + scripted run | 34–38 | Timeline animates |
| 8 | Citations, document preview, placeholders | 39–48 | All 13 pages reachable |
| 9 | Tests + product docs | 49–52 | Foundation shippable |

---

## Phase 1 — Scaffold & theme

### Task 1: Replace Vite deps with Next.js

**Files:**
- Modify: `apps/web/package.json`
- Delete: `apps/web/vite.config.ts`, `apps/web/index.html`, `apps/web/dist/`, `apps/web/.turbo/`, `apps/web/tsconfig.tsbuildinfo`

- [ ] **Step 1: Edit `apps/web/package.json`**

Replace the entire `dependencies`, `devDependencies`, and `scripts` blocks. Keep `name`, `version`, `private`, `type`. Result:

```json
{
  "name": "@hukukos/web",
  "version": "0.2.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev -p 8131",
    "build": "next build",
    "start": "next start -p 8131",
    "typecheck": "tsc --noEmit",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest",
    "clean": "rimraf .turbo .next coverage"
  },
  "dependencies": {
    "@hukukos/api-client": "workspace:*",
    "@hukukos/ui": "workspace:*",
    "@hookform/resolvers": "^3.9.1",
    "@radix-ui/react-accordion": "^1.2.2",
    "@radix-ui/react-avatar": "^1.1.2",
    "@radix-ui/react-dialog": "^1.1.4",
    "@radix-ui/react-dropdown-menu": "^2.1.4",
    "@radix-ui/react-label": "^2.1.1",
    "@radix-ui/react-popover": "^1.1.4",
    "@radix-ui/react-progress": "^1.1.1",
    "@radix-ui/react-scroll-area": "^1.2.2",
    "@radix-ui/react-select": "^2.1.4",
    "@radix-ui/react-separator": "^1.1.1",
    "@radix-ui/react-slot": "^1.1.1",
    "@radix-ui/react-switch": "^1.1.2",
    "@radix-ui/react-tabs": "^1.1.2",
    "@radix-ui/react-tooltip": "^1.1.6",
    "@tanstack/react-query": "^5.62.13",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "cmdk": "^1.0.4",
    "framer-motion": "^11.15.0",
    "lucide-react": "^0.469.0",
    "msw": "^2.7.0",
    "next": "15.1.3",
    "next-themes": "^0.4.4",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "react-hook-form": "^7.54.2",
    "sonner": "^1.7.1",
    "tailwind-merge": "^2.6.0",
    "tailwindcss-animate": "^1.0.7",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@hukukos/config": "workspace:*",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.1.0",
    "@types/node": "^22.10.5",
    "@types/react": "^19.0.2",
    "@types/react-dom": "^19.0.2",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "jsdom": "^25.0.1",
    "postcss": "^8.5.1",
    "rimraf": "^6.0.1",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.3",
    "vite": "^6.0.7",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Delete Vite-only files**

```bash
cd /home/oguz/Masaüstü/HukukOS
rm -f apps/web/vite.config.ts apps/web/index.html apps/web/postcss.config.js apps/web/tailwind.config.js apps/web/tsconfig.tsbuildinfo
rm -rf apps/web/dist apps/web/.turbo apps/web/src
rm -f apps/web/public/favicon.svg
```

- [ ] **Step 3: Replace `apps/web/.env.example`**

Write to `apps/web/.env.example`:

```
NEXT_PUBLIC_USE_MOCKS=true
NEXT_PUBLIC_API_URL=http://localhost:8132
NEXT_PUBLIC_APP_NAME=HukukOS
```

- [ ] **Step 4: Run pnpm install at monorepo root**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm install
```

Expected: installs all workspaces including `@hukukos/web` with the new Next.js deps. No peer-dep errors.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/package.json apps/web/.env.example pnpm-lock.yaml
git rm apps/web/vite.config.ts apps/web/index.html apps/web/postcss.config.js apps/web/tailwind.config.js apps/web/tsconfig.tsbuildinfo 2>/dev/null || true
git rm -rf apps/web/dist apps/web/.turbo apps/web/src apps/web/public 2>/dev/null || true
git commit -m "chore(web): replace Vite scaffold with Next.js 15 + shadcn deps"
```

### Task 2: Configure TypeScript, Next.js, Tailwind, PostCSS

**Files:**
- Create: `apps/web/tsconfig.json`, `apps/web/next.config.ts`, `apps/web/tailwind.config.ts`, `apps/web/postcss.config.mjs`, `apps/web/next-env.d.ts`

- [ ] **Step 1: Write `apps/web/tsconfig.json`**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["next-env.d.ts", "src/**/*.ts", "src/**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules", ".next", "dist"]
}
```

- [ ] **Step 2: Write `apps/web/next.config.ts`**

```ts
import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@hukukos/ui'],
  experimental: {
    // MSW uses Node http APIs in browser; no special config needed
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default config;
```

- [ ] **Step 3: Write `apps/web/tailwind.config.ts`**

```ts
import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    container: {
      center: true,
      padding: '1.5rem',
      screens: { '2xl': '1400px' },
    },
    extend: {
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        success: {
          DEFAULT: 'hsl(var(--success))',
          foreground: 'hsl(var(--success-foreground))',
        },
        warning: {
          DEFAULT: 'hsl(var(--warning))',
          foreground: 'hsl(var(--warning-foreground))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      keyframes: {
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'pulse-soft': 'pulse-soft 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [animate],
};

export default config;
```

- [ ] **Step 4: Write `apps/web/postcss.config.mjs`**

```js
export default {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
```

- [ ] **Step 5: Create `apps/web/next-env.d.ts`**

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />

// NOTE: This file should not be edited
// see https://nextjs.org/docs/app/api-reference/config/typescript for more information.
```

- [ ] **Step 6: Verify typecheck still works (it should — no source files yet)**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web typecheck
```

Expected: passes (no source files means nothing to check).

- [ ] **Step 7: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/tsconfig.json apps/web/next.config.ts apps/web/tailwind.config.ts apps/web/postcss.config.mjs apps/web/next-env.d.ts
git commit -m "chore(web): Next.js + Tailwind + PostCSS config"
```

### Task 3: Global styles, design tokens, fonts

**Files:**
- Create: `apps/web/src/app/globals.css`, `apps/web/src/app/layout.tsx`, `apps/web/public/favicon.svg`

- [ ] **Step 1: Write `apps/web/public/favicon.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">
  <rect width="32" height="32" rx="6" fill="hsl(220, 40%, 18%)"/>
  <path d="M9 9h2v11h7v2H9V9zm10 0h2v14h-2V9z" fill="hsl(40, 50%, 92%)"/>
</svg>
```

- [ ] **Step 2: Write `apps/web/src/app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    /* Light — warm parchment + ink blue */
    --background: 40 30% 98%;
    --foreground: 220 25% 12%;
    --card: 40 30% 100%;
    --card-foreground: 220 25% 12%;
    --popover: 40 30% 100%;
    --popover-foreground: 220 25% 12%;
    --primary: 220 40% 28%;
    --primary-foreground: 40 50% 96%;
    --secondary: 40 25% 94%;
    --secondary-foreground: 220 25% 18%;
    --muted: 40 20% 94%;
    --muted-foreground: 220 12% 42%;
    --accent: 40 60% 88%;
    --accent-foreground: 220 30% 18%;
    --destructive: 0 70% 45%;
    --destructive-foreground: 40 50% 96%;
    --success: 145 50% 38%;
    --success-foreground: 40 50% 96%;
    --warning: 38 90% 48%;
    --warning-foreground: 220 30% 14%;
    --border: 40 15% 86%;
    --input: 40 15% 86%;
    --ring: 220 40% 28%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 222 22% 9%;
    --foreground: 40 25% 94%;
    --card: 222 22% 11%;
    --card-foreground: 40 25% 94%;
    --popover: 222 22% 11%;
    --popover-foreground: 40 25% 94%;
    --primary: 220 50% 70%;
    --primary-foreground: 222 30% 10%;
    --secondary: 222 18% 18%;
    --secondary-foreground: 40 25% 94%;
    --muted: 222 18% 16%;
    --muted-foreground: 40 12% 65%;
    --accent: 40 35% 28%;
    --accent-foreground: 40 50% 92%;
    --destructive: 0 65% 55%;
    --destructive-foreground: 40 50% 96%;
    --success: 145 45% 55%;
    --success-foreground: 222 30% 10%;
    --warning: 38 80% 60%;
    --warning-foreground: 222 30% 10%;
    --border: 222 18% 20%;
    --input: 222 18% 20%;
    --ring: 220 50% 70%;
  }

  * { @apply border-border; }

  html {
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: optimizeLegibility;
  }

  body {
    @apply bg-background text-foreground font-serif;
    font-feature-settings: 'ss01', 'liga', 'kern';
  }

  /* Density modes (set on workspace root via data attribute) */
  [data-density='comfortable'] { font-size: 16px; }
  [data-density='compact'] { font-size: 14px; }

  /* Skip-link for a11y */
  .skip-link {
    @apply sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground;
  }
}

@layer utilities {
  .text-balance { text-wrap: balance; }
  .text-pretty { text-wrap: pretty; }
}
```

- [ ] **Step 3: Write `apps/web/src/app/layout.tsx`**

```tsx
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'HukukOS', template: '%s · HukukOS' },
  description: 'Türk hukuku için kaynak temelli taslak altyapısı.',
  applicationName: 'HukukOS',
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="skip-link">İçeriğe atla</a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

- [ ] **Step 4: Verify `pnpm --filter @hukukos/web typecheck` still passes**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web typecheck
```

Expected: passes (no errors, even though `Providers` is not yet defined — it will be in Task 5).

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/globals.css apps/web/src/app/layout.tsx apps/web/public/favicon.svg
git commit -m "feat(web): design tokens, fonts, root layout"
```

### Task 4: Install shadcn/ui primitives

**Files:**
- Create: `apps/web/components.json`, `apps/web/src/components/ui/*` (CLI-generated), `apps/web/src/lib/utils.ts`

- [ ] **Step 1: Create `apps/web/components.json`**

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "tailwind.config.ts",
    "css": "src/app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/lib/hooks"
  }
}
```

- [ ] **Step 2: Run the shadcn CLI for each primitive**

```bash
cd /home/oguz/Masaüstü/HukukOS/apps/web
pnpm dlx shadcn@latest add button card dialog dropdown-menu input label select separator sheet sidebar skeleton sonner switch table tabs textarea tooltip badge avatar scroll-area popover progress command accordion breadcrumb --yes --overwrite
```

Expected: creates `src/components/ui/*.tsx` for each primitive. No errors.

- [ ] **Step 3: Verify shadcn wrote `src/lib/utils.ts`**

```bash
cat apps/web/src/lib/utils.ts
```

Expected: contains `import { clsx, type ClassValue } from "clsx"` and `import { twMerge } from "tailwind-merge"`, exporting a `cn` function. If the CLI wrote it differently, normalize it to:

```ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

- [ ] **Step 4: Verify shadcn sidebar needed structure**

The shadcn `sidebar` primitive requires a `SidebarProvider` wrapper. Confirm the file `src/components/ui/sidebar.tsx` exports it. (It does by default.) No code change needed.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/components.json apps/web/src/components apps/web/src/lib/utils.ts
git commit -m "feat(web): install shadcn/ui primitives (new-york, neutral)"
```

### Task 5: Mode provider + ModeToggle component

**Files:**
- Create: `apps/web/src/lib/mode/mode-provider.tsx`, `apps/web/src/lib/mode/use-mode.ts`, `apps/web/src/lib/mode/index.ts`, `apps/web/src/lib/i18n/strings.ts`, `apps/web/src/lib/i18n/types.ts`, `apps/web/src/components/app-shell/mode-toggle.tsx`, `apps/web/src/app/providers.tsx`
- Test: `apps/web/src/test/components/mode-toggle.test.tsx`

- [ ] **Step 1: Write `apps/web/src/lib/i18n/types.ts`**

```ts
export type Mode = 'citizen' | 'lawyer';

export interface ModeStrings {
  /** Brand label shown in the topbar */
  brand: string;
  /** Mode toggle labels */
  modeToggleCitizen: string;
  modeToggleLawyer: string;
  /** Tooltip on the toggle */
  modeToggleHint: string;
  /** Citizen-facing primary CTA on a draft document */
  downloadDraftCta: string;
  /** Lawyer-facing primary CTA on a draft document */
  reviewDraftCta: string;
  /** Citizen-facing missing-info panel title */
  whatYouNeedToPrepare: string;
  /** Lawyer-facing missing-info panel title */
  missingInformation: string;
  /** Citizen disclaimer footer band */
  citizenDisclaimer: string;
  /** Lawyer disclaimer tooltip */
  lawyerDisclaimer: string;
  /** Wizard step 1 title — citizen */
  wizardStep1Citizen: string;
  /** Wizard step 1 title — lawyer */
  wizardStep1Lawyer: string;
}

export const strings: Record<Mode, ModeStrings> = {
  citizen: {
    brand: 'HukukOS',
    modeToggleCitizen: 'Vatandaş',
    modeToggleLawyer: 'Avukat',
    modeToggleHint: 'Modu değiştir',
    downloadDraftCta: 'Taslağı indir',
    reviewDraftCta: 'Taslağı incele',
    whatYouNeedToPrepare: 'Hazırlamanız gerekenler',
    missingInformation: 'Eksik bilgi',
    citizenDisclaimer: 'Bu taslak hukuki tavsiye değildir. Bir avukata danışın.',
    lawyerDisclaimer: 'Taslak — inceleme gerektirir.',
    wizardStep1Citizen: 'Ne yapmak istiyorsunuz?',
    wizardStep1Lawyer: 'Dava türü',
  },
  lawyer: {
    brand: 'HukukOS',
    modeToggleCitizen: 'Vatandaş',
    modeToggleLawyer: 'Avukat',
    modeToggleHint: 'Modu değiştir',
    downloadDraftCta: 'Taslağı indir',
    reviewDraftCta: 'Taslağı incele',
    whatYouNeedToPrepare: 'Hazırlamanız gerekenler',
    missingInformation: 'Eksik bilgi',
    citizenDisclaimer: 'Bu taslak hukuki tavsiye değildir. Bir avukata danışın.',
    lawyerDisclaimer: 'Taslak — inceleme gerektirir.',
    wizardStep1Citizen: 'Ne yapmak istiyorsunuz?',
    wizardStep1Lawyer: 'Dava türü',
  },
};
```

- [ ] **Step 2: Write `apps/web/src/lib/mode/mode-provider.tsx`**

```tsx
'use client';

import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Mode } from '@/lib/i18n/types';

const STORAGE_KEY = 'hukukos.mode';

interface ModeContextValue {
  mode: Mode;
  setMode: (mode: Mode) => void;
  toggle: () => void;
  isCitizen: boolean;
  isLawyer: boolean;
}

export const ModeContext = createContext<ModeContextValue | null>(null);

function readInitialMode(): Mode {
  if (typeof window === 'undefined') return 'citizen';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'lawyer' || stored === 'citizen') return stored;
  return 'citizen';
}

export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>('citizen');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setModeState(readInitialMode());
    setHydrated(true);
  }, []);

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.dataset['mode'] = next;
    }
  }, []);

  const toggle = useCallback(() => {
    setMode(mode === 'citizen' ? 'lawyer' : 'citizen');
  }, [mode, setMode]);

  useEffect(() => {
    if (hydrated && typeof document !== 'undefined') {
      document.documentElement.dataset['mode'] = mode;
    }
  }, [mode, hydrated]);

  const value = useMemo<ModeContextValue>(
    () => ({ mode, setMode, toggle, isCitizen: mode === 'citizen', isLawyer: mode === 'lawyer' }),
    [mode, setMode, toggle],
  );

  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}
```

- [ ] **Step 3: Write `apps/web/src/lib/mode/use-mode.ts`**

```ts
'use client';

import { useContext } from 'react';
import { ModeContext } from './mode-provider';

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error('useMode must be used inside <ModeProvider>');
  return ctx;
}
```

- [ ] **Step 4: Write `apps/web/src/lib/mode/index.ts`**

```ts
export { ModeProvider, ModeContext } from './mode-provider';
export { useMode } from './use-mode';
```

- [ ] **Step 5: Write `apps/web/src/components/app-shell/mode-toggle.tsx`**

```tsx
'use client';

import { Scale, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useMode } from '@/lib/mode';
import { strings } from '@/lib/i18n/strings';

export function ModeToggle() {
  const { mode, toggle, isLawyer } = useMode();
  const next = isLawyer ? strings.modeToggleCitizen : strings.modeToggleLawyer;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={toggle}
            aria-label={`${strings.modeToggleHint} → ${next}`}
            className="gap-2"
            data-testid="mode-toggle"
            data-mode={mode}
          >
            {isLawyer ? <Scale className="h-4 w-4" aria-hidden /> : <User className="h-4 w-4" aria-hidden />}
            <span className="text-xs font-sans font-medium">
              {isLawyer ? strings.modeToggleLawyer : strings.modeToggleCitizen}
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{next} moduna geç</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
```

- [ ] **Step 6: Write the test `apps/web/src/test/components/mode-toggle.test.tsx`**

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ModeProvider } from '@/lib/mode/mode-provider';
import { ModeToggle } from '@/components/app-shell/mode-toggle';

describe('ModeToggle', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders the current mode label', () => {
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    const button = screen.getByTestId('mode-toggle');
    expect(button).toHaveAttribute('data-mode', 'citizen');
    expect(button.textContent).toContain('Vatandaş');
  });

  it('toggles to lawyer on click', () => {
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    const button = screen.getByTestId('mode-toggle');
    act(() => {
      fireEvent.click(button);
    });
    expect(button).toHaveAttribute('data-mode', 'lawyer');
    expect(button.textContent).toContain('Avukat');
  });

  it('persists to localStorage', () => {
    render(
      <ModeProvider>
        <ModeToggle />
      </ModeProvider>,
    );
    const button = screen.getByTestId('mode-toggle');
    act(() => {
      fireEvent.click(button);
    });
    expect(window.localStorage.getItem('hukukos.mode')).toBe('lawyer');
  });
});
```

- [ ] **Step 7: Create test setup file `apps/web/src/test/setup.ts`**

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 8: Create vitest config `apps/web/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
```

- [ ] **Step 9: Run the test, see it pass**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test
```

Expected: 3 passing tests in `mode-toggle.test.tsx`. (Other test files don't exist yet, so only this one runs.)

- [ ] **Step 10: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/lib/mode apps/web/src/lib/i18n apps/web/src/components/app-shell/mode-toggle.tsx apps/web/src/test apps/web/vitest.config.ts
git commit -m "feat(web): mode provider + ModeToggle (citizen/lawyer)"
```

### Task 6: Providers + Theme + Query client + MSW placeholder

**Files:**
- Create: `apps/web/src/app/providers.tsx`

- [ ] **Step 1: Write `apps/web/src/app/providers.tsx`**

```tsx
'use client';

import { ThemeProvider } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { ModeProvider } from '@/lib/mode';
import { MSWProvider } from '@/mocks/provider';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 },
          mutations: { retry: 0 },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <ModeProvider>
          <MSWProvider>
            {children}
            <Toaster richColors position="top-right" />
          </MSWProvider>
        </ModeProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
```

- [ ] **Step 2: Stub `apps/web/src/mocks/provider.tsx` (full implementation in Phase 2)**

```tsx
'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

const USE_MOCKS = process.env['NEXT_PUBLIC_USE_MOCKS'] !== 'false';

export function MSWProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!USE_MOCKS);

  useEffect(() => {
    if (!USE_MOCKS) return;
    let cancelled = false;
    (async () => {
      const { worker } = await import('@/mocks/browser');
      await worker.start({ onUnhandledRequest: 'bypass' });
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans text-sm text-muted-foreground">
        HukukOS yükleniyor…
      </div>
    );
  }

  return <>{children}</>;
}
```

- [ ] **Step 3: Verify build**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web typecheck
```

Expected: passes. (The `MSWProvider` will warn about the missing `@/mocks/browser` import until Phase 2, but TypeScript will resolve it lazily. If typecheck fails, add a stub `apps/web/src/mocks/browser.ts` exporting an empty object for now — it will be replaced in Task 9.)

- [ ] **Step 4: Create the stub `apps/web/src/mocks/browser.ts`**

```ts
// Stub. Replaced in Task 9 (MSW worker setup).
export const worker = { start: async () => {} };
```

- [ ] **Step 5: Re-run typecheck**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web typecheck
```

Expected: passes.

- [ ] **Step 6: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/providers.tsx apps/web/src/mocks/browser.ts apps/web/src/mocks/provider.tsx
git commit -m "feat(web): providers stack (theme, query, mode, MSW placeholder)"
```

**End of Phase 1.** The shell renders the "HukukOS yükleniyor…" loading state when run with `pnpm --filter @hukukos/web dev`, because there are no route files yet (Next will show a 404 if you navigate). Add a minimal landing page in Phase 3 to make the shell demo-able.

---

## Phase 2 — API client, schemas, MSW, health

### Task 7: Common Zod schemas

**Files:**
- Create: `apps/web/src/lib/api/schemas/common.ts`, `apps/web/src/lib/api/schemas/index.ts`

- [ ] **Step 1: Write `apps/web/src/lib/api/schemas/common.ts`**

```ts
import { z } from 'zod';

export const IsoDateString = z.string().datetime({ offset: true });
export const Id = z.string().min(1);
export const NonEmptyString = z.string().min(1);

export const Pagination = z.object({ page: z.number().int().positive(), perPage: z.number().int().positive() });

export const ApiError = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type ApiErrorT = z.infer<typeof ApiError>;

export const HealthResponse = z.object({
  status: z.enum(['ok', 'degraded', 'down']),
  version: z.string(),
  uptime: z.number().nonnegative(),
});
export type HealthResponseT = z.infer<typeof HealthResponse>;
```

- [ ] **Step 2: Write `apps/web/src/lib/api/schemas/index.ts`**

```ts
export * from './common';
export * from './matter';
export * from './agent-run';
export * from './citation';
export * from './document';
export * from './source';
export * from './template';
export * from './setting';
export * from './mcp-token';
```

### Task 8: Resource schemas

**Files:**
- Create: `apps/web/src/lib/api/schemas/{matter,agent-run,citation,document,source,template,setting,mcp-token}.ts`

- [ ] **Step 1: Write `apps/web/src/lib/api/schemas/matter.ts`**

```ts
import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const MatterStatus = z.enum(['draft', 'intake_in_progress', 'in_review', 'ready_to_file', 'filed', 'closed']);
export type MatterStatusT = z.infer<typeof MatterStatus>;

export const PartyRole = z.enum(['plaintiff', 'defendant', 'applicant', 'respondent', 'third_party', 'observer']);
export type PartyRoleT = z.infer<typeof PartyRole>;

export const Party = z.object({
  id: Id,
  name: NonEmptyString,
  role: PartyRole,
  isOurClient: z.boolean(),
  contact: z.string().optional(),
});
export type PartyT = z.infer<typeof Party>;

export const Fact = z.object({
  key: NonEmptyString,
  value: z.string(),
  source: z.string().optional(),
  confidence: z.enum(['high', 'medium', 'low']).optional(),
});
export type FactT = z.infer<typeof Fact>;

export const Matter = z.object({
  id: Id,
  title: NonEmptyString,
  status: MatterStatus,
  workflowType: NonEmptyString,
  domain: NonEmptyString,
  jurisdiction: z.literal('TR'),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
  parties: z.array(Party),
  facts: z.array(Fact),
  summary: z.string().optional(),
});
export type MatterT = z.infer<typeof Matter>;

export const MatterCreate = z.object({
  title: NonEmptyString,
  workflowType: NonEmptyString,
  domain: NonEmptyString,
  facts: z.array(Fact),
  parties: z.array(Party).min(1),
});
export type MatterCreateT = z.infer<typeof MatterCreate>;

export const MatterList = z.array(Matter);
```

- [ ] **Step 2: Write `apps/web/src/lib/api/schemas/agent-run.ts`**

```ts
import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const StepType = z.enum([
  'intake',
  'classify',
  'retrieve_sources',
  'checklist',
  'draft',
  'review_citations',
  'finalize',
]);
export type StepTypeT = z.infer<typeof StepType>;

export const StepStatus = z.enum(['pending', 'running', 'complete', 'needs_input', 'error']);
export type StepStatusT = z.infer<typeof StepStatus>;

export const AgentStep = z.object({
  id: Id,
  type: StepType,
  status: StepStatus,
  name: NonEmptyString,
  summary: z.string(),
  startedAt: IsoDateString.optional(),
  completedAt: IsoDateString.optional(),
  durationMs: z.number().int().nonnegative().optional(),
  toolCalls: z
    .array(
      z.object({
        tool: NonEmptyString,
        input: z.record(z.string(), z.unknown()),
        output: z.record(z.string(), z.unknown()).optional(),
        at: IsoDateString,
      }),
    )
    .optional(),
  tokenEstimate: z.number().int().nonnegative().optional(),
  promptForUser: z.string().optional(),
});
export type AgentStepT = z.infer<typeof AgentStep>;

export const AgentRun = z.object({
  id: Id,
  matterId: Id,
  status: z.enum(['queued', 'running', 'paused', 'complete', 'failed']),
  steps: z.array(AgentStep),
  startedAt: IsoDateString,
  completedAt: IsoDateString.optional(),
});
export type AgentRunT = z.infer<typeof AgentRun>;

export const AgentRunList = z.array(AgentRun);

export const AdvanceInput = z.object({
  stepId: Id,
  action: z.enum(['approve', 'reject', 'edit', 'skip']),
  payload: z.record(z.string(), z.unknown()).optional(),
});
export type AdvanceInputT = z.infer<typeof AdvanceInput>;
```

- [ ] **Step 3: Write `apps/web/src/lib/api/schemas/citation.ts`**

```ts
import { z } from 'zod';
import { Id, NonEmptyString } from './common';

export const Confidence = z.enum(['high', 'medium', 'low']);
export type ConfidenceT = z.infer<typeof Confidence>;

export const Citation = z.object({
  id: Id,
  sourceId: Id,
  sourceTitle: NonEmptyString,
  reference: NonEmptyString, // e.g. "6098 sayılı TBK m.417"
  excerpt: z.string(),
  confidence: Confidence,
  documentAnchor: z.string().optional(), // CSS selector
  url: z.string().url().optional(),
});
export type CitationT = z.infer<typeof Citation>;

export const CitationGroup = z.object({
  sourceId: Id,
  sourceTitle: NonEmptyString,
  citations: z.array(Citation),
});
export type CitationGroupT = z.infer<typeof CitationGroup>;

export const CitationList = z.array(CitationGroup);
```

- [ ] **Step 4: Write `apps/web/src/lib/api/schemas/document.ts`**

```ts
import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const DocumentStatus = z.enum(['draft', 'in_review', 'final']);
export type DocumentStatusT = z.infer<typeof DocumentStatus>;

export const Marginalium = z.object({
  id: Id,
  type: z.enum(['comment', 'source', 'warning', 'edit']),
  body: NonEmptyString,
  anchor: z.string(),
});
export type MarginaliumT = z.infer<typeof Marginalium>;

export const Document = z.object({
  id: Id,
  matterId: Id,
  title: NonEmptyString,
  status: DocumentStatus,
  format: z.enum(['html', 'docx', 'pdf']),
  body: z.string(), // HTML
  marginalia: z.array(Marginalium),
  version: z.number().int().positive(),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
});
export type DocumentT = z.infer<typeof Document>;

export const DocumentList = z.array(Document);

export const ExportRequest = z.object({
  format: z.enum(['docx', 'pdf', 'html']),
});
export type ExportRequestT = z.infer<typeof ExportRequest>;

export const ExportResponse = z.object({
  url: z.string().url(),
  format: z.enum(['docx', 'pdf', 'html']),
  expiresAt: IsoDateString,
});
export type ExportResponseT = z.infer<typeof ExportResponse>;
```

- [ ] **Step 5: Write `apps/web/src/lib/api/schemas/source.ts`**

```ts
import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const SourceType = z.enum(['mevzuat', 'ictihat', 'ictihat_birlestirme', 'makale', 'resmi_gazete']);
export type SourceTypeT = z.infer<typeof SourceType>;

export const LegalSource = z.object({
  id: Id,
  title: NonEmptyString,
  type: SourceType,
  jurisdiction: z.literal('TR'),
  reference: z.string().optional(),
  url: z.string().url().optional(),
  lastSyncAt: IsoDateString,
  entryCount: z.number().int().nonnegative(),
  status: z.enum(['active', 'stale', 'disabled']),
});
export type LegalSourceT = z.infer<typeof LegalSource>;

export const LegalSourceList = z.array(LegalSource);
```

- [ ] **Step 6: Write `apps/web/src/lib/api/schemas/template.ts`**

```ts
import { z } from 'zod';
import { Id, NonEmptyString } from './common';

export const Template = z.object({
  id: Id,
  templateId: NonEmptyString,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  title: NonEmptyString,
  description: z.string(),
  domain: NonEmptyString,
  jurisdiction: z.literal('TR'),
  tone: z.enum(['citizen_friendly', 'lawyer_professional']),
});
export type TemplateT = z.infer<typeof Template>;

export const TemplateList = z.array(Template);
```

- [ ] **Step 7: Write `apps/web/src/lib/api/schemas/setting.ts`**

```ts
import { z } from 'zod';

export const Settings = z.object({
  displayName: z.string(),
  email: z.string().email(),
  mode: z.enum(['citizen', 'lawyer']),
  theme: z.enum(['light', 'dark', 'system']),
  notifications: z.object({
    agentStepComplete: z.boolean(),
    citationAdded: z.boolean(),
    exportReady: z.boolean(),
  }),
});
export type SettingsT = z.infer<typeof Settings>;

export const SettingsPatch = Settings.partial();
export type SettingsPatchT = z.infer<typeof SettingsPatch>;
```

- [ ] **Step 8: Write `apps/web/src/lib/api/schemas/mcp-token.ts`**

```ts
import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const McpToken = z.object({
  id: Id,
  label: NonEmptyString,
  prefix: z.string(),
  scopes: z.array(z.string()),
  createdAt: IsoDateString,
  lastUsedAt: IsoDateString.optional(),
  expiresAt: IsoDateString.optional(),
});
export type McpTokenT = z.infer<typeof McpToken>;

export const McpTokenList = z.array(McpToken);

export const McpTokenCreate = z.object({
  label: NonEmptyString,
  scopes: z.array(z.string()).min(1),
  expiresAt: IsoDateString.optional(),
});
export type McpTokenCreateT = z.infer<typeof McpTokenCreate>;

export const McpTokenCreateResponse = McpToken.extend({ secret: NonEmptyString });
export type McpTokenCreateResponseT = z.infer<typeof McpTokenCreateResponse>;
```

- [ ] **Step 9: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/lib/api/schemas
git commit -m "feat(web): Zod schemas for all API resources"
```

### Task 9: MSW handlers + fixtures + browser worker

**Files:**
- Create: `apps/web/src/mocks/fixtures/*.ts`, `apps/web/src/mocks/state.ts`, `apps/web/src/mocks/handlers.ts`, `apps/web/src/mocks/browser.ts`, `apps/web/src/mocks/node.ts`, `apps/web/public/mockServiceWorker.js`

- [ ] **Step 1: Run MSW init to generate `mockServiceWorker.js`**

```bash
cd /home/oguz/Masaüstü/HukukOS/apps/web
pnpm dlx msw init public/ --save
```

Expected: creates `public/mockServiceWorker.js`.

- [ ] **Step 2: Write `apps/web/src/mocks/fixtures/matters.ts`**

```ts
import type { MatterT } from '@/lib/api/schemas/matter';

export const matterFixtures: MatterT[] = [
  {
    id: 'mat_01HWIS_AKDI',
    title: 'İş akdi feshi — işe iade talebi',
    status: 'in_review',
    workflowType: 'is-akdi-feshi',
    domain: 'is-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-05-21T10:14:00.000+03:00',
    updatedAt: '2026-06-04T17:02:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Ayşe Kaya', role: 'plaintiff', isOurClient: true, contact: 'ayse@example.com' },
      { id: 'p_2', name: 'Mavi Lojistik A.Ş.', role: 'defendant', isOurClient: false },
    ],
    facts: [
      { key: 'calisma_suresi_yil', value: '4', source: 'kullanici', confidence: 'high' },
      { key: 'fesih_tarihi', value: '2026-04-12', source: 'kullanici', confidence: 'high' },
      { key: 'isveren_ekipman_eksigi', value: 'Yok', confidence: 'medium' },
    ],
    summary: 'Haksız fesih iddiası; 4 yıllık çalışan, yazılı bildirim yok, ihbar ödenmemiş.',
  },
  {
    id: 'mat_01KIRA_TAHLIYE',
    title: 'Kira sözleşmesi tahliye — kiracı itirazı',
    status: 'ready_to_file',
    workflowType: 'kira-tahliye',
    domain: 'borclar-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-05-12T14:00:00.000+03:00',
    updatedAt: '2026-06-03T09:30:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Mehmet Demir', role: 'plaintiff', isOurClient: true },
      { id: 'p_2', name: 'Selin Aydın', role: 'defendant', isOurClient: false },
    ],
    facts: [
      { key: 'sozlesme_bitis', value: '2026-06-30', confidence: 'high' },
      { key: 'kira_odeme_durumu', value: '2 ay gecikme', confidence: 'high' },
    ],
    summary: 'İhtarname gönderildi; tahliye talepli dava açılacak.',
  },
  {
    id: 'mat_01TUKETICI',
    title: 'Tüketici şikayeti — ayıplı mal',
    status: 'draft',
    workflowType: 'tuketici-sikayeti',
    domain: 'tuketici-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-06-04T20:00:00.000+03:00',
    updatedAt: '2026-06-05T08:00:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Zeynep Çelik', role: 'applicant', isOurClient: true },
      { id: 'p_2', name: 'Beyaz Elektronik Ltd.', role: 'respondent', isOurClient: false },
    ],
    facts: [
      { key: 'satin_alma_tarihi', value: '2026-03-15', confidence: 'high' },
      { key: 'ayip_turu', value: 'Ekran çizikleri, ilk açılışta', confidence: 'high' },
    ],
  },
  {
    id: 'mat_01IDARI',
    title: 'İdari itiraz — vergi cezası',
    status: 'filed',
    workflowType: 'idari-itiraz',
    domain: 'idare-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-04-10T11:00:00.000+03:00',
    updatedAt: '2026-05-22T16:00:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Anadolu Yazılım A.Ş.', role: 'applicant', isOurClient: true },
      { id: 'p_2', name: 'Gelir İdaresi Başkanlığı', role: 'respondent', isOurClient: false },
    ],
    facts: [],
    summary: 'Vergi mahkemesine dava açıldı; duruşma 2026-09-14.',
  },
];
```

- [ ] **Step 3: Write `apps/web/src/mocks/fixtures/agent-runs.ts`**

```ts
import type { AgentRunT, AgentStepT } from '@/lib/api/schemas/agent-run';

const step = (id: string, type: AgentStepT['type'], name: string, summary: string, idx: number): AgentStepT => ({
  id,
  type,
  status: idx === 0 ? 'running' : 'pending',
  name,
  summary,
  promptForUser: type === 'checklist' ? 'Eksik bilgi var mı kontrol edin.' : undefined,
});

export const initialSteps: AgentStepT[] = [
  step('s1', 'intake', 'Bilgi alma', 'Vatandaşın anlattığı olayları yapılandırılmış alanlara ayırıyoruz.', 0),
  step('s2', 'classify', 'Sınıflandırma', 'Hukuki alanı ve uygun iş akışını belirliyoruz.', 1),
  step('s3', 'retrieve_sources', 'Kaynak tarama', 'İlgili mevzuat ve içtihatları getiriyoruz.', 2),
  step('s4', 'checklist', 'Eksik bilgi kontrolü', 'Taslak için gerekli tüm bilgilerin toplandığını doğruluyoruz.', 3),
  step('s5', 'draft', 'Taslak oluşturma', 'Dilekçe bölümlerini üretiyoruz.', 4),
  step('s6', 'review_citations', 'Alıntı doğrulama', 'Her hukuki iddianın bir kaynağa bağlı olduğunu kontrol ediyoruz.', 5),
  step('s7', 'finalize', 'Sonuçlandırma', 'Taslağı son biçimine getirip kullanıma hazırlıyoruz.', 6),
];

export const agentRunFixtures: AgentRunT[] = [
  {
    id: 'run_01HWIS',
    matterId: 'mat_01HWIS_AKDI',
    status: 'running',
    steps: structuredClone(initialSteps),
    startedAt: '2026-06-05T09:00:00.000+03:00',
  },
  {
    id: 'run_01KIRA',
    matterId: 'mat_01KIRA_TAHLIYE',
    status: 'complete',
    steps: initialSteps.map((s, i) => ({
      ...s,
      status: 'complete' as const,
      startedAt: '2026-06-03T09:00:00.000+03:00',
      completedAt: '2026-06-03T09:01:00.000+03:00',
      durationMs: 1000 * (i + 1),
    })),
    startedAt: '2026-06-03T09:00:00.000+03:00',
    completedAt: '2026-06-03T09:01:08.000+03:00',
  },
];
```

- [ ] **Step 4: Write `apps/web/src/mocks/fixtures/citations.ts`**

```ts
import type { CitationGroupT } from '@/lib/api/schemas/citation';

export const citationFixtures: Record<string, CitationGroupT[]> = {
  mat_01HWIS_AKDI: [
    {
      sourceId: 'src_tbk',
      sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
      citations: [
        {
          id: 'cit_1',
          sourceId: 'src_tbk',
          sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
          reference: 'm.417 — Fesih bildirimi',
          excerpt: 'Belirsiz süreli hizmet sözleşmesinin feshinden önce, bildirim süresi kadar beklenir.',
          confidence: 'high',
          url: 'https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=6098',
        },
        {
          id: 'cit_2',
          sourceId: 'src_tbk',
          sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
          reference: 'm.425 — Haksız fesih halinde işverenin ödeyeceği tazminat',
          excerpt: 'İşveren, işçinin hizmet süresine göre belirlenen miktarda tazminat ödemekle yükümlüdür.',
          confidence: 'high',
        },
      ],
    },
    {
      sourceId: 'src_isk',
      sourceTitle: '4857 sayılı İş Kanunu',
      citations: [
        {
          id: 'cit_3',
          sourceId: 'src_isk',
          sourceTitle: '4857 sayılı İş Kanunu',
          reference: 'm.18 — Geçerli fesih sebepleri',
          excerpt: 'İşveren, işçinin yetersizliği veya davranışları nedeniyle fesih yoluna gidemez; usulüne uygun olmalıdır.',
          confidence: 'medium',
        },
      ],
    },
  ],
  mat_01KIRA_TAHLIYE: [
    {
      sourceId: 'src_tbk',
      sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
      citations: [
        {
          id: 'cit_4',
          sourceId: 'src_tbk',
          sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
          reference: 'm.315 — Kira ödeme borcunun ihlali',
          excerpt: 'Kiracı, kira bedelini ödemede temerrüde düşerse, kiraya veren yazılı bildirimle sözleşmeyi feshedebilir.',
          confidence: 'high',
        },
      ],
    },
  ],
  mat_01TUKETICI: [],
  mat_01IDARI: [],
};
```

- [ ] **Step 5: Write `apps/web/src/mocks/fixtures/documents.ts`**

```ts
import type { DocumentT } from '@/lib/api/schemas/document';

const sampleBody = `<article class="prose prose-slate max-w-none">
  <h1>İŞE İADE DAVASI DİLEKÇESİ</h1>
  <p><strong>Sayın … Mahkemesine</strong></p>
  <p>Davacı, davalı işveren bünyesinde <em>4 (dört) yıl</em> süreyle çalışmış olup <strong>12/04/2026</strong> tarihinde yazılı bildirim yapılmaksızın iş akdi feshedilmiştir <a href="#cit_1">[1]</a>.</p>
  <h2>Olaylar</h2>
  <p>Davacı, … <a href="#cit_3">[3]</a></p>
  <h2>Hukuki Sebepler</h2>
  <p>4857 sayılı İş Kanunu m.18 gereğince fesih geçersizdir <a href="#cit_2">[2]</a>.</p>
  <h2>Sonuç ve İstem</h2>
  <p>Yukarıda açıklanan sebeplerle feshin geçersizliğine ve davacının işe iadesine karar verilmesini saygıyla arz ve talep ederiz.</p>
</article>`;

export const documentFixtures: DocumentT[] = [
  {
    id: 'doc_01HWIS_v3',
    matterId: 'mat_01HWIS_AKDI',
    title: 'İşe iade dilekçesi — v3',
    status: 'in_review',
    format: 'html',
    body: sampleBody,
    marginalia: [
      { id: 'm_1', type: 'source', body: 'TBK m.417', anchor: '#cit_1' },
      { id: 'm_2', type: 'source', body: 'İşK m.18', anchor: '#cit_3' },
    ],
    version: 3,
    createdAt: '2026-06-04T17:00:00.000+03:00',
    updatedAt: '2026-06-05T08:00:00.000+03:00',
  },
  {
    id: 'doc_01HWIS_v2',
    matterId: 'mat_01HWIS_AKDI',
    title: 'İşe iade dilekçesi — v2',
    status: 'draft',
    format: 'html',
    body: sampleBody.replace('v3', 'v2'),
    marginalia: [],
    version: 2,
    createdAt: '2026-06-03T15:00:00.000+03:00',
    updatedAt: '2026-06-04T10:00:00.000+03:00',
  },
];
```

- [ ] **Step 6: Write `apps/web/src/mocks/fixtures/sources.ts`**

```ts
import type { LegalSourceT } from '@/lib/api/schemas/source';

export const sourceFixtures: LegalSourceT[] = [
  {
    id: 'src_tbk',
    title: 'Türk Borçlar Kanunu',
    type: 'mevzuat',
    jurisdiction: 'TR',
    reference: '6098 sayılı Kanun',
    url: 'https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=6098',
    lastSyncAt: '2026-06-04T03:00:00.000+03:00',
    entryCount: 649,
    status: 'active',
  },
  {
    id: 'src_isk',
    title: 'İş Kanunu',
    type: 'mevzuat',
    jurisdiction: 'TR',
    reference: '4857 sayılı Kanun',
    url: 'https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=4857',
    lastSyncAt: '2026-06-04T03:00:00.000+03:00',
    entryCount: 122,
    status: 'active',
  },
  {
    id: 'src_yargitay_9hd',
    title: 'Yargıtay 9. Hukuk Dairesi içtihatları',
    type: 'ictihat',
    jurisdiction: 'TR',
    lastSyncAt: '2026-06-03T22:00:00.000+03:00',
    entryCount: 12834,
    status: 'active',
  },
  {
    id: 'src_ibk',
    title: 'İçtihatları Birleştirme Kararları',
    type: 'ictihat_birlestirme',
    jurisdiction: 'TR',
    lastSyncAt: '2026-05-12T03:00:00.000+03:00',
    entryCount: 312,
    status: 'active',
  },
  {
    id: 'src_tkhk',
    title: 'Tüketicinin Korunması Hakkında Kanun',
    type: 'mevzuat',
    jurisdiction: 'TR',
    reference: '6502 sayılı Kanun',
    lastSyncAt: '2026-06-04T03:00:00.000+03:00',
    entryCount: 87,
    status: 'active',
  },
  {
    id: 'src_rg',
    title: 'Resmi Gazete',
    type: 'resmi_gazete',
    jurisdiction: 'TR',
    lastSyncAt: '2026-06-05T03:00:00.000+03:00',
    entryCount: 41203,
    status: 'active',
  },
];
```

- [ ] **Step 7: Write `apps/web/src/mocks/fixtures/templates.ts`**

```ts
import type { TemplateT } from '@/lib/api/schemas/template';

export const templateFixtures: TemplateT[] = [
  { id: 't_1', templateId: 'tr-iş-akdi-feshi', version: '1.0.0', title: 'İş akdi feshi dilekçesi', description: 'Genel iş hukuku dilekçe taslağı.', domain: 'is-hukuku', jurisdiction: 'TR', tone: 'lawyer_professional' },
  { id: 't_2', templateId: 'tr-kira-tahliye', version: '1.0.0', title: 'Kira tahliye dilekçesi', description: 'Kira sözleşmesinin feshi sonrası tahliye talepli dilekçe.', domain: 'borclar-hukuku', jurisdiction: 'TR', tone: 'lawyer_professional' },
  { id: 't_3', templateId: 'tr-tuketici-sikayet', version: '1.0.0', title: 'Tüketici şikayeti dilekçesi', description: 'Tüketici hakem heyetine başvuru taslağı.', domain: 'tuketici-hukuku', jurisdiction: 'TR', tone: 'citizen_friendly' },
  { id: 't_4', templateId: 'tr-idari-itiraz', version: '1.0.0', title: 'İdari itiraz dilekçesi', description: 'Vergi veya idari cezalara karşı itiraz taslağı.', domain: 'idare-hukuku', jurisdiction: 'TR', tone: 'lawyer_professional' },
  { id: 't_5', templateId: 'tr-cimer', version: '1.0.0', title: 'CİMER başvurusu', description: 'Cumhurbaşkanlığı İletişim Merkezi başvuru metni.', domain: 'idare-hukuku', jurisdiction: 'TR', tone: 'citizen_friendly' },
];
```

- [ ] **Step 8: Write `apps/web/src/mocks/fixtures/settings.ts`**

```ts
import type { SettingsT } from '@/lib/api/schemas/setting';

export const defaultSettings: SettingsT = {
  displayName: 'Demo Kullanıcı',
  email: 'demo@hukukos.local',
  mode: 'citizen',
  theme: 'system',
  notifications: { agentStepComplete: true, citationAdded: true, exportReady: true },
};
```

- [ ] **Step 9: Write `apps/web/src/mocks/fixtures/mcp-tokens.ts`**

```ts
import type { McpTokenT } from '@/lib/api/schemas/mcp-token';

export const mcpTokenFixtures: McpTokenT[] = [
  {
    id: 'tok_1',
    label: 'Claude Code',
    prefix: 'hkos_8a3f',
    scopes: ['matters:read', 'documents:read', 'agent-runs:read'],
    createdAt: '2026-05-20T10:00:00.000+03:00',
    lastUsedAt: '2026-06-04T18:00:00.000+03:00',
  },
  {
    id: 'tok_2',
    label: 'Masaüstü test',
    prefix: 'hkos_19bc',
    scopes: ['matters:read'],
    createdAt: '2026-04-02T10:00:00.000+03:00',
  },
];
```

- [ ] **Step 10: Write `apps/web/src/mocks/fixtures/index.ts`**

```ts
export { matterFixtures } from './matters';
export { agentRunFixtures, initialSteps } from './agent-runs';
export { citationFixtures } from './citations';
export { documentFixtures } from './documents';
export { sourceFixtures } from './sources';
export { templateFixtures } from './templates';
export { defaultSettings } from './settings';
export { mcpTokenFixtures } from './mcp-tokens';
```

- [ ] **Step 11: Write `apps/web/src/mocks/state.ts` (in-memory state for scripted run)**

```ts
import type { AgentRunT, AgentStepT } from '@/lib/api/schemas/agent-run';
import { agentRunFixtures, initialSteps } from './fixtures/agent-runs';

const state = new Map<string, AgentRunT>(agentRunFixtures.map((r) => [r.id, structuredClone(r)]));

const STEP_DURATION_MS = 1400;
let timer: ReturnType<typeof setInterval> | null = null;

function tick() {
  for (const run of state.values()) {
    if (run.status !== 'running') continue;
    const currentIdx = run.steps.findIndex((s) => s.status === 'running');
    if (currentIdx >= 0) {
      const step = run.steps[currentIdx]!;
      step.status = 'complete';
      step.completedAt = new Date().toISOString();
      step.durationMs = STEP_DURATION_MS;
      const next = run.steps[currentIdx + 1];
      if (next) {
        next.status = 'running';
        next.startedAt = new Date().toISOString();
      } else {
        run.status = 'complete';
        run.completedAt = new Date().toISOString();
      }
    }
  }
}

export function startScriptedRun() {
  if (timer) return;
  // Kick the first step
  for (const run of state.values()) {
    if (run.status === 'running') {
      const first = run.steps[0];
      if (first && first.status === 'pending') {
        first.status = 'running';
        first.startedAt = new Date().toISOString();
      }
    }
  }
  timer = setInterval(tick, STEP_DURATION_MS);
}

export function getRun(id: string): AgentRunT | undefined {
  return state.get(id);
}

export function listRunsForMatter(matterId: string): AgentRunT[] {
  return Array.from(state.values()).filter((r) => r.matterId === matterId);
}

export function resetRuns() {
  state.clear();
  for (const r of agentRunFixtures) {
    const cloned: AgentRunT = { ...r, steps: r.steps.map((s) => ({ ...s, status: 'pending' as const })) };
    state.set(r.id, cloned);
  }
}
```

- [ ] **Step 12: Write `apps/web/src/mocks/handlers.ts`**

```ts
import { http, HttpResponse, delay } from 'msw';
import { matterFixtures } from './fixtures/matters';
import { agentRunFixtures } from './fixtures/agent-runs';
import { citationFixtures } from './fixtures/citations';
import { documentFixtures } from './fixtures/documents';
import { sourceFixtures } from './fixtures/sources';
import { templateFixtures } from './fixtures/templates';
import { defaultSettings } from './fixtures/settings';
import { mcpTokenFixtures } from './fixtures/mcp-tokens';
import { getRun, listRunsForMatter, startScriptedRun } from './state';

let settings = structuredClone(defaultSettings);
const mcpTokens = structuredClone(mcpTokenFixtures);

startScriptedRun();

const BASE = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:8132';

export const handlers = [
  http.get(`${BASE}/health`, async () => {
    await delay(120);
    return HttpResponse.json({ status: 'ok', version: '0.2.0', uptime: 4242 });
  }),

  http.get(`${BASE}/matters`, async () => {
    await delay(200);
    return HttpResponse.json(matterFixtures);
  }),

  http.post(`${BASE}/matters`, async ({ request }) => {
    await delay(400);
    const body = (await request.json()) as { title: string; workflowType: string; domain: string };
    const created = {
      id: `mat_${Date.now().toString(36)}`,
      title: body.title,
      status: 'draft' as const,
      workflowType: body.workflowType,
      domain: body.domain,
      jurisdiction: 'TR' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      parties: [],
      facts: [],
    };
    matterFixtures.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get(`${BASE}/matters/:id`, async ({ params }) => {
    await delay(200);
    const m = matterFixtures.find((x) => x.id === params['id']);
    if (!m) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Matter bulunamadı' }, { status: 404 });
    return HttpResponse.json(m);
  }),

  http.get(`${BASE}/matters/:id/agent-runs`, async ({ params }) => {
    await delay(180);
    return HttpResponse.json(listRunsForMatter(String(params['id'])));
  }),

  http.get(`${BASE}/agent-runs/:id`, async ({ params }) => {
    await delay(140);
    const run = getRun(String(params['id']));
    if (!run) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Run bulunamadı' }, { status: 404 });
    return HttpResponse.json(run);
  }),

  http.post(`${BASE}/agent-runs/:id/advance`, async ({ params, request }) => {
    await delay(200);
    const run = getRun(String(params['id']));
    if (!run) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Run bulunamadı' }, { status: 404 });
    const body = (await request.json()) as { stepId: string; action: 'approve' | 'reject' | 'edit' | 'skip' };
    const step = run.steps.find((s) => s.id === body.stepId);
    if (!step) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Step bulunamadı' }, { status: 404 });
    step.status = 'complete';
    const idx = run.steps.indexOf(step);
    const next = run.steps[idx + 1];
    if (next) {
      next.status = 'running';
      next.startedAt = new Date().toISOString();
    } else {
      run.status = 'complete';
    }
    return HttpResponse.json(run);
  }),

  http.get(`${BASE}/matters/:id/citations`, async ({ params }) => {
    await delay(180);
    return HttpResponse.json(citationFixtures[String(params['id'])] ?? []);
  }),

  http.get(`${BASE}/matters/:id/documents`, async ({ params }) => {
    await delay(200);
    return HttpResponse.json(documentFixtures.filter((d) => d.matterId === params['id']));
  }),

  http.get(`${BASE}/documents/:id`, async ({ params }) => {
    await delay(180);
    const d = documentFixtures.find((x) => x.id === params['id']);
    if (!d) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Belge bulunamadı' }, { status: 404 });
    return HttpResponse.json(d);
  }),

  http.post(`${BASE}/documents/:id/export`, async ({ request }) => {
    await delay(600);
    const body = (await request.json()) as { format: 'docx' | 'pdf' | 'html' };
    return HttpResponse.json({
      url: `data:text/plain;charset=utf-8,Taslak%20(${body.format})`,
      format: body.format,
      expiresAt: new Date(Date.now() + 1000 * 60 * 5).toISOString(),
    });
  }),

  http.get(`${BASE}/sources`, async () => {
    await delay(160);
    return HttpResponse.json(sourceFixtures);
  }),

  http.get(`${BASE}/sources/:id`, async ({ params }) => {
    await delay(160);
    const s = sourceFixtures.find((x) => x.id === params['id']);
    if (!s) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Kaynak bulunamadı' }, { status: 404 });
    return HttpResponse.json(s);
  }),

  http.get(`${BASE}/templates`, async () => {
    await delay(140);
    return HttpResponse.json(templateFixtures);
  }),

  http.get(`${BASE}/settings`, async () => {
    await delay(80);
    return HttpResponse.json(settings);
  }),

  http.patch(`${BASE}/settings`, async ({ request }) => {
    await delay(160);
    const body = (await request.json()) as Record<string, unknown>;
    settings = { ...settings, ...body, notifications: { ...settings.notifications, ...((body['notifications'] as object) ?? {}) } };
    return HttpResponse.json(settings);
  }),

  http.get(`${BASE}/mcp-tokens`, async () => {
    await delay(120);
    return HttpResponse.json(mcpTokens);
  }),

  http.post(`${BASE}/mcp-tokens`, async ({ request }) => {
    await delay(220);
    const body = (await request.json()) as { label: string; scopes: string[] };
    const created = {
      id: `tok_${Date.now().toString(36)}`,
      label: body.label,
      prefix: `hkos_${Math.random().toString(36).slice(2, 6)}`,
      scopes: body.scopes,
      createdAt: new Date().toISOString(),
      secret: `hkos_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`,
    };
    mcpTokens.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.delete(`${BASE}/mcp-tokens/:id`, async ({ params }) => {
    await delay(140);
    const idx = mcpTokens.findIndex((t) => t.id === params['id']);
    if (idx < 0) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Token bulunamadı' }, { status: 404 });
    mcpTokens.splice(idx, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
```

- [ ] **Step 13: Write `apps/web/src/mocks/browser.ts`**

```ts
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);
```

- [ ] **Step 14: Write `apps/web/src/mocks/node.ts`**

```ts
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

export const server = setupServer(...handlers);
```

- [ ] **Step 15: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/mocks apps/web/public/mockServiceWorker.js
git commit -m "feat(web): MSW handlers + fixtures + scripted agent run"
```

### Task 10: Typed API client

**Files:**
- Create: `apps/web/src/lib/api/client.ts`, `apps/web/src/lib/api/{health,matters,agent-runs,citations,documents,sources,templates,settings,mcp-tokens}.ts`, `apps/web/src/lib/api/index.ts`, `apps/web/src/lib/hooks/{use-matters,use-agent-run,use-citations,use-document,index}.ts`

- [ ] **Step 1: Write `apps/web/src/lib/api/client.ts`**

```ts
import type { ZodType } from 'zod';
import { ApiError } from './schemas/common';

const BASE = (typeof window !== 'undefined' ? '' : process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:8132');

export class ApiClientError extends Error {
  constructor(public status: number, public code: string, public details?: Record<string, unknown>) {
    super(`${code}: ${message}`);
    this.name = 'ApiClientError';
  }
}

export interface RequestOptions {
  signal?: AbortSignal;
  query?: Record<string, string | number | boolean | undefined>;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(path.replace(/^\//, ''), `${BASE}/`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

export async function request<TSchema extends ZodType>(
  schema: TSchema,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  opts: RequestOptions = {},
): Promise<z.infer<TSchema>> {
  const url = buildUrl(path, opts.query);
  const init: RequestInit = {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: opts.signal,
  };

  const res = await fetch(url, init);
  if (!res.ok) {
    if (res.status === 204) return undefined as z.infer<TSchema>;
    const json = (await res.json().catch(() => ({}))) as { code?: string; message?: string; details?: Record<string, unknown> };
    throw new ApiClientError(res.status, json.code ?? 'UNKNOWN', json.details);
  }
  if (res.status === 204) return undefined as z.infer<TSchema>;
  const data = await res.json();
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new ApiClientError(500, 'SCHEMA_MISMATCH', { issues: parsed.error.issues });
  }
  return parsed.data;
}
```

- [ ] **Step 2: Write `apps/web/src/lib/api/health.ts`**

```ts
import { request } from './client';
import { HealthResponse } from './schemas/common';

export const health = {
  get: () => request(HealthResponse, 'GET', '/health'),
};
```

- [ ] **Step 3: Write `apps/web/src/lib/api/matters.ts`**

```ts
import { request } from './client';
import { Matter, MatterCreate, MatterList } from './schemas/matter';

export const matters = {
  list: (signal?: AbortSignal) => request(MatterList, 'GET', '/matters', undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(Matter, 'GET', `/matters/${id}`, undefined, { signal }),
  create: (input: z.infer<typeof MatterCreate>) => request(Matter, 'POST', '/matters', input),
};
```

- [ ] **Step 4: Write `apps/web/src/lib/api/agent-runs.ts`**

```ts
import { request } from './client';
import { AdvanceInput, AgentRun, AgentRunList } from './schemas/agent-run';

export const agentRuns = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(AgentRunList, 'GET', `/matters/${matterId}/agent-runs`, undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(AgentRun, 'GET', `/agent-runs/${id}`, undefined, { signal }),
  advance: (id: string, body: z.infer<typeof AdvanceInput>) =>
    request(AgentRun, 'POST', `/agent-runs/${id}/advance`, body),
};
```

- [ ] **Step 5: Write `apps/web/src/lib/api/citations.ts`**

```ts
import { request } from './client';
import { CitationList } from './schemas/citation';

export const citations = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(CitationList, 'GET', `/matters/${matterId}/citations`, undefined, { signal }),
};
```

- [ ] **Step 6: Write `apps/web/src/lib/api/documents.ts`**

```ts
import { request } from './client';
import { Document, DocumentList, ExportRequest, ExportResponse } from './schemas/document';

export const documents = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(DocumentList, 'GET', `/matters/${matterId}/documents`, undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(Document, 'GET', `/documents/${id}`, undefined, { signal }),
  export: (id: string, body: z.infer<typeof ExportRequest>) =>
    request(ExportResponse, 'POST', `/documents/${id}/export`, body),
};
```

- [ ] **Step 7: Write `apps/web/src/lib/api/sources.ts`**

```ts
import { request } from './client';
import { LegalSource, LegalSourceList } from './schemas/source';

export const sources = {
  list: (signal?: AbortSignal) => request(LegalSourceList, 'GET', '/sources', undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(LegalSource, 'GET', `/sources/${id}`, undefined, { signal }),
};
```

- [ ] **Step 8: Write `apps/web/src/lib/api/templates.ts`**

```ts
import { request } from './client';
import { TemplateList } from './schemas/template';

export const templates = {
  list: (signal?: AbortSignal) => request(TemplateList, 'GET', '/templates', undefined, { signal }),
};
```

- [ ] **Step 9: Write `apps/web/src/lib/api/settings.ts`**

```ts
import { request } from './client';
import { Settings, SettingsPatch } from './schemas/setting';

export const settings = {
  get: (signal?: AbortSignal) => request(Settings, 'GET', '/settings', undefined, { signal }),
  patch: (body: z.infer<typeof SettingsPatch>) => request(Settings, 'PATCH', '/settings', body),
};
```

- [ ] **Step 10: Write `apps/web/src/lib/api/mcp-tokens.ts`**

```ts
import { request } from './client';
import { McpTokenCreate, McpTokenCreateResponse, McpTokenList } from './schemas/mcp-token';

export const mcpTokens = {
  list: (signal?: AbortSignal) => request(McpTokenList, 'GET', '/mcp-tokens', undefined, { signal }),
  create: (body: z.infer<typeof McpTokenCreate>) =>
    request(McpTokenCreateResponse, 'POST', '/mcp-tokens', body),
  revoke: (id: string) => request(z.never(), 'DELETE', `/mcp-tokens/${id}`),
};
```

(Note: `mcp-tokens.ts` needs `z` imported. Add at the top: `import { z } from 'zod';`.)

- [ ] **Step 11: Write `apps/web/src/lib/api/index.ts`**

```ts
export * from './client';
export { health } from './health';
export { matters } from './matters';
export { agentRuns } from './agent-runs';
export { citations } from './citations';
export { documents } from './documents';
export { sources } from './sources';
export { templates } from './templates';
export { settings } from './settings';
export { mcpTokens } from './mcp-tokens';
```

- [ ] **Step 12: Write TanStack Query hooks `apps/web/src/lib/hooks/use-matters.ts`**

```ts
'use client';

import { useQuery } from '@tanstack/react-query';
import { matters } from '@/lib/api';
import type { MatterT } from '@/lib/api/schemas/matter';

export function useMatters() {
  return useQuery<MatterT[]>({
    queryKey: ['matters'],
    queryFn: ({ signal }) => matters.list(signal),
  });
}

export function useMatter(id: string) {
  return useQuery<MatterT>({
    queryKey: ['matters', id],
    queryFn: ({ signal }) => matters.get(id, signal),
    enabled: Boolean(id),
  });
}
```

- [ ] **Step 13: Write `apps/web/src/lib/hooks/use-agent-run.ts`**

```ts
'use client';

import { useQuery } from '@tanstack/react-query';
import { agentRuns } from '@/lib/api';
import type { AgentRunT } from '@/lib/api/schemas/agent-run';

export function useAgentRun(id: string | undefined) {
  return useQuery<AgentRunT>({
    queryKey: ['agent-run', id],
    queryFn: ({ signal }) => agentRuns.get(id!, signal),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 2000;
      return data.status === 'running' ? 2000 : false;
    },
  });
}

export function useAgentRunsForMatter(matterId: string | undefined) {
  return useQuery<AgentRunT[]>({
    queryKey: ['agent-runs', 'matter', matterId],
    queryFn: ({ signal }) => agentRuns.listForMatter(matterId!, signal),
    enabled: Boolean(matterId),
  });
}
```

- [ ] **Step 14: Write `apps/web/src/lib/hooks/use-citations.ts`**

```ts
'use client';

import { useQuery } from '@tanstack/react-query';
import { citations } from '@/lib/api';
import type { CitationGroupT } from '@/lib/api/schemas/citation';

export function useCitationsForMatter(matterId: string | undefined) {
  return useQuery<CitationGroupT[]>({
    queryKey: ['citations', 'matter', matterId],
    queryFn: ({ signal }) => citations.listForMatter(matterId!, signal),
    enabled: Boolean(matterId),
  });
}
```

- [ ] **Step 15: Write `apps/web/src/lib/hooks/use-document.ts`**

```ts
'use client';

import { useQuery } from '@tanstack/react-query';
import { documents } from '@/lib/api';
import type { DocumentT } from '@/lib/api/schemas/document';

export function useDocument(id: string | undefined) {
  return useQuery<DocumentT>({
    queryKey: ['document', id],
    queryFn: ({ signal }) => documents.get(id!, signal),
    enabled: Boolean(id),
  });
}

export function useDocumentsForMatter(matterId: string | undefined) {
  return useQuery<DocumentT[]>({
    queryKey: ['documents', 'matter', matterId],
    queryFn: ({ signal }) => documents.listForMatter(matterId!, signal),
    enabled: Boolean(matterId),
  });
}
```

- [ ] **Step 16: Write `apps/web/src/lib/hooks/index.ts`**

```ts
export { useMatters, useMatter } from './use-matters';
export { useAgentRun, useAgentRunsForMatter } from './use-agent-run';
export { useCitationsForMatter } from './use-citations';
export { useDocument, useDocumentsForMatter } from './use-document';
```

- [ ] **Step 17: Verify typecheck + build**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web typecheck
pnpm --filter @hukukos/web build
```

Expected: typecheck passes. Build may warn about missing root `page.tsx` for `/` route — add a stub `apps/web/src/app/page.tsx` redirecting to `/pano` or skip until Phase 3.

For now, add a stub root page:

```tsx
// apps/web/src/app/page.tsx
import { redirect } from 'next/navigation';
export default function Root() { redirect('/pano'); }
```

- [ ] **Step 18: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/lib/api apps/web/src/lib/hooks apps/web/src/app/page.tsx
git commit -m "feat(web): typed API client + Zod schemas + TanStack Query hooks"
```

### Task 11: Health check smoke page

**Files:**
- Create: `apps/web/src/app/(app)/pano/page.tsx` (smoke version — full version in Phase 4)

- [ ] **Step 1: Write a temporary smoke page that shows the health status**

```tsx
// apps/web/src/app/(app)/pano/page.tsx
'use client';

import { useQuery } from '@tanstack/react-query';
import { health } from '@/lib/api';

export default function DashboardPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['health'],
    queryFn: () => health.get(),
    refetchInterval: 5000,
  });

  return (
    <div className="p-8 font-sans">
      <h1 className="text-2xl font-semibold">Pano</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sistem durumu kontrol ediliyor…</p>
      <div className="mt-6 rounded-lg border bg-card p-4 font-mono text-sm">
        {isLoading && <span>Yükleniyor…</span>}
        {isError && <span className="text-destructive">Hata: {String(error)}</span>}
        {data && (
          <pre>{JSON.stringify(data, null, 2)}</pre>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Run dev and verify**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web dev
```

Open `http://localhost:8131/pano` in a browser. Expected: page shows a JSON object with `status: "ok"`, `version: "0.2.0"`, `uptime: 4242`. The page polls every 5s.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/pano/page.tsx
git commit -m "feat(web): health check smoke page (mocked)"
```

### Task 12: Unit tests for the typed client

**Files:**
- Create: `apps/web/src/test/api/client.test.ts`, `apps/web/src/test/api/schemas.test.ts`

- [ ] **Step 1: Write `apps/web/src/test/api/schemas.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { Matter, MatterCreate } from '@/lib/api/schemas/matter';

describe('Matter schema', () => {
  it('accepts a valid matter', () => {
    const result = Matter.safeParse({
      id: 'm1',
      title: 'Test',
      status: 'draft',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      jurisdiction: 'TR',
      createdAt: '2026-06-05T10:00:00.000+03:00',
      updatedAt: '2026-06-05T10:00:00.000+03:00',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(true);
  });

  it('rejects an unknown status', () => {
    const result = Matter.safeParse({
      id: 'm1',
      title: 'Test',
      status: 'unknown',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      jurisdiction: 'TR',
      createdAt: '2026-06-05T10:00:00.000+03:00',
      updatedAt: '2026-06-05T10:00:00.000+03:00',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(false);
  });

  it('MatterCreate requires at least one party', () => {
    const result = MatterCreate.safeParse({
      title: 'Test',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 2: Write `apps/web/src/test/api/client.test.ts`**

```ts
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { request, ApiClientError } from '@/lib/api/client';
import { HealthResponse } from '@/lib/api/schemas/common';
import { MatterList } from '@/lib/api/schemas/matter';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('api.request', () => {
  it('parses a successful response with the schema', async () => {
    server.use(
      http.get('*/health', () =>
        HttpResponse.json({ status: 'ok', version: '1.0.0', uptime: 100 }),
      ),
    );
    const data = await request(HealthResponse, 'GET', '/health');
    expect(data.status).toBe('ok');
  });

  it('throws ApiClientError on 4xx', async () => {
    server.use(
      http.get('*/health', () =>
        HttpResponse.json({ code: 'BAD', message: 'no' }, { status: 400 }),
      ),
    );
    await expect(request(HealthResponse, 'GET', '/health')).rejects.toBeInstanceOf(ApiClientError);
  });

  it('throws SCHEMA_MISMATCH when the body does not parse', async () => {
    server.use(
      http.get('*/matters', () => HttpResponse.json([{ wrong: 'shape' }])),
    );
    try {
      await request(MatterList, 'GET', '/matters');
      expect.fail('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ApiClientError);
      expect((e as ApiClientError).code).toBe('SCHEMA_MISMATCH');
    }
  });
});
```

- [ ] **Step 3: Run the tests**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test
```

Expected: 3 + 3 = 6 tests passing.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/test/api
git commit -m "test(web): schemas + typed client request/response parsing"
```

**End of Phase 2.** `GET /health` returns mocked OK; typed client parses every response with Zod; the smoke `/pano` page proves the wiring.

---

## Phase 3 — Landing + Login placeholder

### Task 13: Marketing layout + header + footer

**Files:**
- Create: `apps/web/src/app/(marketing)/layout.tsx`, `apps/web/src/app/(marketing)/marketing-header.tsx`, `apps/web/src/app/(marketing)/marketing-footer.tsx`, `apps/web/src/components/states/*.tsx`, `apps/web/src/components/states/index.ts`

- [ ] **Step 1: Write `apps/web/src/components/states/empty-state.tsx`**

```tsx
import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface Props {
  icon?: ReactNode;
  title: string;
  description?: string;
  cta?: ReactNode;
}

export function EmptyState({ icon = <Inbox className="h-8 w-8" aria-hidden />, title, description, cta }: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="rounded-full bg-muted p-3 text-muted-foreground">{icon}</div>
      <h3 className="font-serif text-lg font-medium">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {cta && <div className="mt-2">{cta}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/states/loading-skeleton.tsx`**

```tsx
import { cn } from '@/lib/utils';

interface Props {
  shape?: 'list' | 'detail' | 'workspace' | 'timeline';
  className?: string;
}

export function LoadingSkeleton({ shape = 'list', className }: Props) {
  if (shape === 'list') {
    return (
      <div className={cn('space-y-3', className)}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse-soft rounded-md border bg-card" />
        ))}
      </div>
    );
  }
  if (shape === 'detail') {
    return (
      <div className={cn('space-y-4', className)}>
        <div className="h-8 w-2/3 animate-pulse-soft rounded bg-muted" />
        <div className="h-4 w-1/3 animate-pulse-soft rounded bg-muted" />
        <div className="h-40 animate-pulse-soft rounded bg-muted" />
        <div className="h-4 w-full animate-pulse-soft rounded bg-muted" />
        <div className="h-4 w-5/6 animate-pulse-soft rounded bg-muted" />
      </div>
    );
  }
  if (shape === 'workspace') {
    return (
      <div className={cn('grid grid-cols-12 gap-4', className)}>
        <div className="col-span-3 h-[60vh] animate-pulse-soft rounded bg-muted" />
        <div className="col-span-6 h-[60vh] animate-pulse-soft rounded bg-muted" />
        <div className="col-span-3 h-[60vh] animate-pulse-soft rounded bg-muted" />
      </div>
    );
  }
  // timeline
  return (
    <div className={cn('flex gap-2', className)}>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="h-9 w-24 animate-pulse-soft rounded-full bg-muted" />
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Write `apps/web/src/components/states/error-state.tsx`**

```tsx
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  code?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ code, message, onRetry }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="rounded-full bg-destructive/10 p-3 text-destructive">
        <AlertCircle className="h-8 w-8" aria-hidden />
      </div>
      {code && <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{code}</p>}
      <p className="max-w-md text-sm text-foreground">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tekrar dene
        </Button>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Write `apps/web/src/components/states/success-state.tsx`**

```tsx
import { CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  title: string;
  description?: string;
  cta?: ReactNode;
}

export function SuccessState({ title, description, cta }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="rounded-full bg-success/10 p-3 text-success">
        <CheckCircle2 className="h-8 w-8" aria-hidden />
      </div>
      <h3 className="font-serif text-lg font-medium">{title}</h3>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {cta && <div className="mt-2">{cta}</div>}
    </div>
  );
}
```

- [ ] **Step 5: Write `apps/web/src/components/states/index.ts`**

```ts
export { EmptyState } from './empty-state';
export { LoadingSkeleton } from './loading-skeleton';
export { ErrorState } from './error-state';
export { SuccessState } from './success-state';
```

- [ ] **Step 6: Write `apps/web/src/app/(marketing)/marketing-header.tsx`**

```tsx
import Link from 'next/link';
import { ThemeToggle } from '@/components/app-shell/theme-toggle';
import { Button } from '@/components/ui/button';

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-serif text-lg font-semibold">
          <span aria-hidden className="inline-block h-6 w-6 rounded-sm bg-primary" />
          HukukOS
        </Link>
        <nav className="hidden items-center gap-8 font-sans text-sm text-muted-foreground md:flex">
          <a href="#ozellikler" className="hover:text-foreground">Özellikler</a>
          <a href="#avukatlar" className="hover:text-foreground">Avukatlar için</a>
          <a href="#vatandaslar" className="hover:text-foreground">Vatandaşlar için</a>
          <a href="#guvenlik" className="hover:text-foreground">Güvenlik</a>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild size="sm" variant="ghost">
            <Link href="/giris">Giriş</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/giris">Başla</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 7: Write `apps/web/src/components/app-shell/theme-toggle.tsx`**

```tsx
'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Tema değiştir"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      {mounted && resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
```

- [ ] **Step 8: Write `apps/web/src/app/(marketing)/marketing-footer.tsx`**

```tsx
import Link from 'next/link';

export function MarketingFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-muted/40">
      <div className="container grid gap-8 py-12 font-sans text-sm md:grid-cols-4">
        <div>
          <p className="font-serif text-base font-semibold">HukukOS</p>
          <p className="mt-2 max-w-xs text-muted-foreground">
            Türk hukuku için kaynak temelli taslak altyapısı.
          </p>
        </div>
        <div>
          <p className="font-medium">Ürün</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li><Link href="/pano">Pano</Link></li>
            <li><Link href="/isler">İşler</Link></li>
            <li><Link href="/kaynak-yonetimi">Kaynak Yönetimi</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-medium">Geliştirici</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li><Link href="/api-anahtarlari">API Anahtarları</Link></li>
            <li><a href="#mcp">MCP Sunucusu</a></li>
          </ul>
        </div>
        <div>
          <p className="font-medium">Hukuki</p>
          <p className="mt-2 text-muted-foreground">
            HukukOS bir taslak üretim aracıdır. Üretilen belgeler hukuki tavsiye yerine geçmez;
            bir avukat tarafından incelenmelidir.
          </p>
        </div>
      </div>
      <div className="border-t border-border">
        <p className="container py-4 text-center text-xs text-muted-foreground">
          © 2026 HukukOS — Açık kaynak modüler mimari.
        </p>
      </div>
    </footer>
  );
}
```

- [ ] **Step 9: Write `apps/web/src/app/(marketing)/layout.tsx`**

```tsx
import { MarketingHeader } from './marketing-header';
import { MarketingFooter } from './marketing-footer';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader />
      <main id="main" className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
```

### Task 14: Landing page sections

**Files:**
- Create: `apps/web/src/components/landing/*.tsx` (8 files), `apps/web/src/app/(marketing)/page.tsx`

- [ ] **Step 1: Write `apps/web/src/components/landing/hero.tsx`**

```tsx
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Hero() {
  return (
    <section className="container py-20 md:py-28">
      <p className="font-sans text-xs uppercase tracking-[0.2em] text-muted-foreground">
        Hukuki altyapı · v0.2
      </p>
      <h1 className="mt-4 max-w-4xl text-balance font-serif text-4xl font-semibold leading-[1.1] tracking-tight md:text-6xl">
        HukukOS — <span className="text-primary">Kaynak temelli</span> hukuki taslak altyapısı.
      </h1>
      <p className="mt-6 max-w-2xl text-pretty font-serif text-lg text-muted-foreground md:text-xl">
        Vatandaşlar için anlaşılır dilekçe taslakları, avukatlar için kaynak denetlenebilir
        iş akışları. Her iddia bir kaynağa bağlı; her taslak bir avukatın incelemesinden geçer.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Button asChild size="lg">
          <Link href="/giris">
            Taslak sorgu başlat <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/isler">İşlerimi gör</Link>
        </Button>
      </div>
      <p className="mt-6 max-w-xl font-sans text-xs text-muted-foreground">
        Taslaklar hukuki tavsiye değildir. Bir avukata danışın.
      </p>
    </section>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/landing/audience-section.tsx`**

```tsx
import { Scale, UserRound } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface Audience {
  id: string;
  title: string;
  for: string;
  bullets: string[];
  icon: React.ReactNode;
}

const audiences: Audience[] = [
  {
    id: 'vatandaslar',
    title: 'Vatandaşlar için',
    for: 'CIMER, KVKK, tüketici hakem heyeti gibi başvurularda rehber.',
    bullets: [
      'Sade dille ne yapmak istediğinizi anlatın.',
      'Sistem sizin için uygun dilekçeyi seçsin ve taslak oluştursun.',
      '"Hazırlamanız gerekenler" listesi ile başvurunuzu tamamlayın.',
    ],
    icon: <UserRound className="h-5 w-5" aria-hidden />,
  },
  {
    id: 'avukatlar',
    title: 'Avukatlar için',
    for: 'Müvekkil dosyalarınızı yapılandırılmış iş akışlarıyla yönetin.',
    bullets: [
      'Her hukuki iddia bir kaynağa bağlıdır; alıntıya tıklayın, kaynağı açın.',
      'Şablon varyantları arasında farkları görün, ihtiyacınız olana geçin.',
      'Taslak versiyonları arasında kıyaslama, inceleme notları, gözden geçirme akışı.',
    ],
    icon: <Scale className="h-5 w-5" aria-hidden />,
  },
];

export function AudienceSection() {
  return (
    <section id="vatandaslar" className="container py-16">
      <h2 className="font-serif text-3xl font-semibold tracking-tight">İki farklı kullanıcı, tek temel.</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        Modu değiştirdiğinizde HukukOS sizinle konuşma biçimini değiştirir; altyapı aynı kalır.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {audiences.map((a) => (
          <Card key={a.id} id={a.id === 'avukatlar' ? 'avukatlar' : undefined}>
            <CardHeader>
              <div className="flex items-center gap-2 text-primary">
                {a.icon}
                <CardTitle>{a.title}</CardTitle>
              </div>
              <CardDescription>{a.for}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 font-sans text-sm">
                {a.bullets.map((b, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 3: Write `apps/web/src/components/landing/feature-grid.tsx`**

```tsx
import { BookOpen, GitBranch, Layers, MessageSquare, ShieldCheck, Workflow } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

const features = [
  { icon: BookOpen, title: 'Kaynak temelli', desc: 'Her hukuki iddia gerçek bir kaynaktan alınmış alıntıya bağlıdır. Uydurma alıntı yapılmaz.' },
  { icon: Workflow, title: 'İş akışı birinci sınıf', desc: 'Kullanıcı niyeti adımlara ayrılır; her adım kaynaklara dayandırılır.' },
  { icon: Layers, title: 'Modüler mimari', desc: 'Web, API ve worker ayrı ayrı dağıtılabilir. Hukuki mantık UI\'a sızmaz.' },
  { icon: MessageSquare, title: 'MCP uyumlu', desc: 'Claude, Claude Code ve diğer ajanlar için yerleşik Model Context Protocol sunucusu.' },
  { icon: GitBranch, title: 'Güncellenebilir kaynaklar', desc: 'Mevzuat, içtihat ve içtihat birleştirme kararları adaptörler arkasındadır.' },
  { icon: ShieldCheck, title: 'Güvenli sınırlar', desc: 'Üretilen her belge taslaktır. Hukuki tavsiye yerine geçmez; bir avukat tarafından incelenmelidir.' },
];

export function FeatureGrid() {
  return (
    <section id="ozellikler" className="container py-16">
      <h2 className="font-serif text-3xl font-semibold tracking-tight">Altyapının temel taşları.</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <Card key={f.title}>
            <CardHeader>
              <div className="flex items-center gap-2 text-primary">
                <f.icon className="h-5 w-5" aria-hidden />
                <CardTitle className="text-base">{f.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-foreground/80">{f.desc}</CardDescription>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Write `apps/web/src/components/landing/source-grounded-section.tsx`**

```tsx
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { BookMarked } from 'lucide-react';

export function SourceGroundedSection() {
  return (
    <section id="kaynaklar" className="bg-muted/40 py-16">
      <div className="container grid items-start gap-8 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-3xl font-semibold tracking-tight">Her iddia bir kaynağa bağlı.</h2>
          <p className="mt-3 max-w-prose text-muted-foreground">
            Taslak metinlerdeki her hukuki iddia, gerçek bir mevzuat, içtihat veya makaleye
            dayanır. Alıntıya tıkladığınızda ilgili maddeyi, mahkeme kararını veya kaynağı
            doğrudan açarsınız. Sistem uydurma referans üretmez.
          </p>
          <ul className="mt-6 space-y-2 font-sans text-sm text-foreground/80">
            <li>· Madde referansı, mahkeme kararı no veya kaynak başlığı</li>
            <li>· Her alıntı için güven düzeyi (yüksek / orta / düşük)</li>
            <li>· Alıntıya tıklayınca belgenin ilgili yerine atlar</li>
          </ul>
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <BookMarked className="h-5 w-5" aria-hidden />
              <CardTitle>Örnek alıntı</CardTitle>
            </div>
            <CardDescription>6098 sayılı TBK · m.417</CardDescription>
          </CardHeader>
          <CardContent>
            <blockquote className="border-l-2 border-primary/40 pl-4 font-serif italic text-foreground/80">
              "Belirsiz süreli hizmet sözleşmesinin feshinden önce, bildirim süresi kadar beklenir."
            </blockquote>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-success/10 px-2.5 py-1 font-sans text-xs text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> Yüksek güven
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Write `apps/web/src/components/landing/mcp-infra-section.tsx`**

```tsx
import { Code2, Cpu, Network } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export function MCPInfraSection() {
  return (
    <section id="mcp" className="container py-16">
      <h2 className="font-serif text-3xl font-semibold tracking-tight">MCP ve ajan altyapısı.</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        HukukOS, harici ajanların (Claude, Claude Code vb.) aynı iş akışlarına ve
        kaynaklara güvenli şekilde erişmesi için Model Context Protocol (MCP) sunar.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Cpu className="h-5 w-5" aria-hidden />
              <CardTitle>Araçlar</CardTitle>
            </div>
            <CardDescription>İş oluşturma, kaynak tarama, taslak getirme.</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            <code>create_matter(input)</code><br />
            <code>retrieve(query)</code><br />
            <code>get_draft(id)</code>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Network className="h-5 w-5" aria-hidden />
              <CardTitle>Kapsamlar</CardTitle>
            </div>
            <CardDescription>Her token için okuma / yazma kapsamı.</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            <code>matters:read</code><br />
            <code>documents:read</code><br />
            <code>agent-runs:read</code>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Code2 className="h-5 w-5" aria-hidden />
              <CardTitle>SDK</CardTitle>
            </div>
            <CardDescription>TypeScript ve Python istemcileri.</CardDescription>
          </CardHeader>
          <CardContent className="font-mono text-xs">
            <code>import {'{ HukukOS }'} from '@hukukos/sdk'</code>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
```

- [ ] **Step 6: Write `apps/web/src/components/landing/safety-section.tsx`**

```tsx
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export function SafetySection() {
  return (
    <section id="guvenlik" className="container py-16">
      <h2 className="font-serif text-3xl font-semibold tracking-tight">Güvenli sınırlar, her zaman.</h2>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        HukukOS bir taslak üretim aracıdır. Üretilen hiçbir belge nihai hukuki tavsiye
        değildir; bir avukat tarafından incelenmeden kullanılmamalıdır.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden />
              <CardTitle>Taslak işareti</CardTitle>
            </div>
            <CardDescription>Her belgenin üstünde görünür taslak bandı.</CardDescription>
          </CardHeader>
          <CardContent className="font-sans text-sm text-foreground/80">
            Üretilen her belgenin başlığında "Taslak — inceleme gerektirir" bandı yer
            alır. Vatandaş modunda ek olarak "Hukuki tavsiye değildir" uyarısı görünür.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-warning">
              <AlertTriangle className="h-5 w-5" aria-hidden />
              <CardTitle>Uydurma alıntı yok</CardTitle>
            </div>
            <CardDescription>Alıntılar yalnızca doğrulanmış kaynaklardan gelir.</CardDescription>
          </CardHeader>
          <CardContent className="font-sans text-sm text-foreground/80">
            Sistem bir kaynağa ulaşamıyorsa, o iddia için taslağı ya boş bırakır ya da
            avukatın doldurması için açıkça işaretler.
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
```

- [ ] **Step 7: Write `apps/web/src/components/landing/landing-cta.tsx`**

```tsx
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

export function LandingCTA() {
  return (
    <section className="container py-20 text-center">
      <h2 className="font-serif text-3xl font-semibold tracking-tight md:text-4xl">
        Hukuki işleriniz için sağlam bir temel.
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
        Taslak üretiminden kaynak doğrulamaya, ajan iş akışlarından MCP entegrasyonuna —
        HukukOS açık ve denetlenebilir bir altyapı sunar.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/giris">Başla <ArrowRight className="ml-2 h-4 w-4" /></Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/isler">İşleri gör</Link>
        </Button>
      </div>
    </section>
  );
}
```

- [ ] **Step 8: Write `apps/web/src/components/landing/index.ts`**

```ts
export { Hero } from './hero';
export { AudienceSection } from './audience-section';
export { FeatureGrid } from './feature-grid';
export { SourceGroundedSection } from './source-grounded-section';
export { MCPInfraSection } from './mcp-infra-section';
export { SafetySection } from './safety-section';
export { LandingCTA } from './landing-cta';
```

- [ ] **Step 9: Write `apps/web/src/app/(marketing)/page.tsx`**

```tsx
import {
  Hero,
  AudienceSection,
  FeatureGrid,
  SourceGroundedSection,
  MCPInfraSection,
  SafetySection,
  LandingCTA,
} from '@/components/landing';

export default function LandingPage() {
  return (
    <>
      <Hero />
      <AudienceSection />
      <FeatureGrid />
      <SourceGroundedSection />
      <MCPInfraSection />
      <SafetySection />
      <LandingCTA />
    </>
  );
}
```

- [ ] **Step 10: Verify in browser**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web dev
```

Open `http://localhost:8131/`. Expected: full landing with hero, two-audience grid, feature grid, source-grounded section with sample quote, MCP section with code blocks, safety section, CTA. Toggle dark mode from the header.

- [ ] **Step 11: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(marketing) apps/web/src/components/landing apps/web/src/components/states apps/web/src/components/app-shell/theme-toggle.tsx
git commit -m "feat(web): marketing layout, states, landing page"
```

### Task 15: Login placeholder page

**Files:**
- Create: `apps/web/src/app/(marketing)/giris/page.tsx`, `apps/web/src/app/(marketing)/giris/login-form.tsx`

- [ ] **Step 1: Write `apps/web/src/app/(marketing)/giris/login-form.tsx`**

```tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ModeToggle } from '@/components/app-shell/mode-toggle';

const schema = z.object({ email: z.string().email('Geçerli bir e-posta girin'), password: z.string().min(1) });
type FormData = z.infer<typeof schema>;

export function LoginForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async () => {
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 350));
    router.push('/pano');
  });

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>HukukOS'a giriş</CardTitle>
          <ModeToggle />
        </div>
        <CardDescription>
          Bu önizlemede herhangi bir e-posta ve parola kabul edilir.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4 font-sans">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-posta</Label>
            <Input id="email" type="email" autoComplete="email" placeholder="ornek@hukukos.local" {...register('email')} />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Parola</Label>
            <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" {...register('password')} />
            {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Giriş yapılıyor…' : 'Giriş'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/app/(marketing)/giris/page.tsx`**

```tsx
import { LoginForm } from './login-form';

export const metadata = { title: 'Giriş' };

export default function LoginPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <LoginForm />
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Open `http://localhost:8131/giris`. Submit any email + password. Expected: 350ms loading then redirect to `/pano`. (The `/pano` page is the smoke version from Task 11 — full version comes in Phase 4.)

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(marketing)/giris
git commit -m "feat(web): login placeholder (accepts any input → /pano)"
```

### Task 16: 404 page

**Files:**
- Create: `apps/web/src/app/not-found.tsx`

- [ ] **Step 1: Write `apps/web/src/app/not-found.tsx`**

```tsx
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container flex min-h-[60vh] flex-col items-center justify-center gap-4 py-16 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">404</p>
      <h1 className="font-serif text-4xl font-semibold">Bu sayfa bulunamadı</h1>
      <p className="max-w-md text-muted-foreground">Aradığınız sayfa taşınmış veya hiç var olmamış olabilir.</p>
      <Button asChild>
        <Link href="/">Ana sayfaya dön</Link>
      </Button>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/not-found.tsx
git commit -m "feat(web): 404 page"
```

**End of Phase 3.** The marketing surface is complete: landing with all 7 sections, login placeholder, 404, theme toggle, mode toggle visible in the login form.

---

## Phase 4 — App shell, Dashboard, Matters list

### Task 17: App shell — Sidebar

**Files:**
- Create: `apps/web/src/components/app-shell/sidebar.tsx`, `apps/web/src/components/app-shell/index.ts`

- [ ] **Step 1: Write `apps/web/src/components/app-shell/sidebar.tsx`**

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, FileText, KeyRound, LayoutDashboard, Library, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMode } from '@/lib/mode';

const items = [
  { href: '/pano', label: 'Pano', icon: LayoutDashboard },
  { href: '/isler', label: 'İşler', icon: Briefcase },
  { href: '/kaynak-yonetimi', label: 'Kaynak Yönetimi', icon: Library },
  { href: '/ayarlar', label: 'Ayarlar', icon: Settings },
  { href: '/api-anahtarlari', label: 'API Anahtarları', icon: KeyRound },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { mode } = useMode();

  return (
    <aside
      aria-label="Yan menü"
      data-mode={mode}
      className="hidden w-60 shrink-0 border-r border-border bg-card md:flex md:flex-col"
    >
      <div className="flex h-14 items-center border-b border-border px-4">
        <Link href="/pano" className="flex items-center gap-2 font-serif text-base font-semibold">
          <span aria-hidden className="inline-block h-5 w-5 rounded-sm bg-primary" />
          HukukOS
        </Link>
      </div>
      <nav className="flex-1 space-y-1 p-2 font-sans text-sm">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={active}
              className={cn(
                'flex items-center gap-2 rounded-md px-3 py-2 text-foreground/80 transition-colors hover:bg-muted',
                active && 'bg-muted font-medium text-foreground',
              )}
            >
              <item.icon className="h-4 w-4" aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border p-3 font-sans text-[10px] uppercase tracking-wider text-muted-foreground">
        v0.2.0 · Taslak
      </div>
    </aside>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/app-shell/index.ts`**

```ts
export { Sidebar } from './sidebar';
export { Topbar } from './topbar';
export { ModeToggle } from './mode-toggle';
export { ThemeToggle } from './theme-toggle';
export { UserMenu } from './user-menu';
export { SearchTrigger } from './search-trigger';
export { Breadcrumb } from './breadcrumb';
```

### Task 18: App shell — Topbar + UserMenu + SearchTrigger + Breadcrumb

**Files:**
- Create: `apps/web/src/components/app-shell/topbar.tsx`, `apps/web/src/components/app-shell/user-menu.tsx`, `apps/web/src/components/app-shell/search-trigger.tsx`, `apps/web/src/components/app-shell/breadcrumb.tsx`

- [ ] **Step 1: Write `apps/web/src/components/app-shell/search-trigger.tsx`**

```tsx
'use client';

import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';

export function SearchTrigger() {
  const [shortcut, setShortcut] = useState('Ctrl K');
  useEffect(() => {
    const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
    setShortcut(isMac ? '⌘ K' : 'Ctrl K');
  }, []);

  return (
    <button
      type="button"
      onClick={() => alert('Arama v0.3\'te eklenecek.')}
      className="hidden h-9 w-72 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 font-sans text-sm text-muted-foreground transition-colors hover:bg-muted md:flex"
      aria-label="Ara"
    >
      <Search className="h-4 w-4" aria-hidden />
      <span>İş, belge veya kaynak ara…</span>
      <span className="ml-auto rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-mono">{shortcut}</span>
    </button>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/app-shell/user-menu.tsx`**

```tsx
'use client';

import { ChevronDown, LogOut, User } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export function UserMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 px-2">
          <Avatar className="h-7 w-7">
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-sans">DK</AvatarFallback>
          </Avatar>
          <span className="hidden font-sans text-sm md:inline">Demo Kullanıcı</span>
          <ChevronDown className="hidden h-3 w-3 md:inline" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="font-sans">
        <DropdownMenuLabel>Demo hesabı</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled>
          <User className="mr-2 h-4 w-4" /> Profil (v0.3)
        </DropdownMenuItem>
        <DropdownMenuItem disabled>
          <LogOut className="mr-2 h-4 w-4" /> Çıkış (v0.3)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

- [ ] **Step 3: Write `apps/web/src/components/app-shell/breadcrumb.tsx`**

```tsx
import Link from 'next/link';

export interface Crumb { href?: string; label: string }

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Konum" className="font-sans text-xs text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i} className="flex items-center gap-1">
              {c.href && !last ? (
                <Link href={c.href} className="hover:text-foreground">{c.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className={last ? 'text-foreground' : ''}>{c.label}</span>
              )}
              {!last && <span aria-hidden className="text-muted-foreground/60">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
```

- [ ] **Step 4: Write `apps/web/src/components/app-shell/topbar.tsx`**

```tsx
'use client';

import { ModeToggle } from './mode-toggle';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';
import { SearchTrigger } from './search-trigger';
import type { Crumb } from './breadcrumb';
import { Breadcrumb } from './breadcrumb';

export function Topbar({ crumbs }: { crumbs?: Crumb[] }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
      {crumbs && <Breadcrumb items={crumbs} />}
      <div className="ml-auto flex items-center gap-2">
        <SearchTrigger />
        <ModeToggle />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
```

### Task 19: App shell layout

**Files:**
- Create: `apps/web/src/app/(app)/layout.tsx`

- [ ] **Step 1: Write `apps/web/src/app/(app)/layout.tsx`**

```tsx
import { Sidebar } from '@/components/app-shell/sidebar';
import { Topbar } from '@/components/app-shell/topbar';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main" className="flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Open `http://localhost:8131/pano`. Expected: sidebar on the left with the 5 nav items, topbar on top with the smoke health check, main content area below. Mode toggle works; theme toggle works.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/layout.tsx apps/web/src/components/app-shell
git commit -m "feat(web): app shell (sidebar + topbar + breadcrumb + user menu)"
```

### Task 20: Dashboard

**Files:**
- Modify: `apps/web/src/app/(app)/pano/page.tsx` (replace the smoke version)

- [ ] **Step 1: Replace `apps/web/src/app/(app)/pano/page.tsx` with the real dashboard**

```tsx
'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, FileText, Layers, Plus } from 'lucide-react';
import { useMatters } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { health } from '@/lib/api';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const statusLabels: Record<MatterStatusT, string> = {
  draft: 'Taslak',
  intake_in_progress: 'Bilgi toplama',
  in_review: 'İncelemede',
  ready_to_file: 'Sunuma hazır',
  filed: 'Dosyalandı',
  closed: 'Kapalı',
};

const statusVariant: Record<MatterStatusT, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  draft: 'outline',
  intake_in_progress: 'secondary',
  in_review: 'secondary',
  ready_to_file: 'default',
  filed: 'default',
  closed: 'outline',
};

export default function DashboardPage() {
  const matters = useMatters();
  const healthQ = useQuery({ queryKey: ['health'], queryFn: () => health.get(), refetchInterval: 5000 });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Pano</h1>
          <p className="mt-1 font-sans text-sm text-muted-foreground">
            Devam eden işler, son etkinlikler ve sistem durumu.
          </p>
        </div>
        <Button asChild>
          <Link href="/isler/yeni"><Plus className="mr-2 h-4 w-4" /> Yeni iş</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Toplam iş</CardDescription>
            <CardTitle className="text-3xl font-serif">
              {matters.data ? matters.data.length : <span className="text-muted-foreground">—</span>}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>İncelemede</CardDescription>
            <CardTitle className="text-3xl font-serif">
              {matters.data ? matters.data.filter((m) => m.status === 'in_review').length : '—'}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Sistem</CardDescription>
            <CardTitle className="flex items-center gap-2 font-sans text-base">
              <span className={`h-2 w-2 rounded-full ${healthQ.data?.status === 'ok' ? 'bg-success' : 'bg-muted-foreground'}`} />
              {healthQ.data ? `v${healthQ.data.version}` : 'Kontrol ediliyor…'}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold">Son işler</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/isler">Tümü <ArrowRight className="ml-1 h-3 w-3" /></Link>
          </Button>
        </div>
        {matters.isLoading && <LoadingSkeleton shape="list" />}
        {matters.isError && <ErrorState code="FETCH_FAILED" message="İşler yüklenemedi." onRetry={() => matters.refetch()} />}
        {matters.data && matters.data.length === 0 && (
          <EmptyState
            title="Henüz iş yok"
            description="Yeni bir iş oluşturarak başlayın."
            cta={<Button asChild><Link href="/isler/yeni">Yeni iş oluştur</Link></Button>}
          />
        )}
        {matters.data && matters.data.length > 0 && (
          <div className="space-y-2">
            {matters.data.slice(0, 4).map((m) => (
              <Link
                key={m.id}
                href={`/isler/${m.id}`}
                className="flex items-center justify-between rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="truncate font-serif text-base font-medium">{m.title}</p>
                  <p className="font-sans text-xs text-muted-foreground">
                    {m.domain} · {new Date(m.updatedAt).toLocaleDateString('tr-TR')}
                  </p>
                </div>
                <Badge variant={statusVariant[m.status]}>{statusLabels[m.status]}</Badge>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 font-serif text-xl font-semibold">Hızlı erişim</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link href="/isler" className="group flex items-center gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50">
            <Layers className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-serif text-sm font-medium">Tüm işler</p>
              <p className="font-sans text-xs text-muted-foreground">Taslak ve devam eden dosyalar</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link href="/kaynak-yonetimi" className="group flex items-center gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50">
            <FileText className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-serif text-sm font-medium">Kaynak yönetimi</p>
              <p className="font-sans text-xs text-muted-foreground">Mevzuat ve içtihat</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link href="/api-anahtarlari" className="group flex items-center gap-3 rounded-md border border-border bg-card p-4 transition-colors hover:bg-muted/50">
            <Plus className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-serif text-sm font-medium">MCP token</p>
              <p className="font-sans text-xs text-muted-foreground">Ajan erişimi için</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Open `http://localhost:8131/pano`. Expected: title, three KPI cards, last-4-matters list, three quick-access cards. Click a matter → navigates to `/isler/[id]` (which doesn't exist yet — Next shows the 404 page).

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/pano/page.tsx
git commit -m "feat(web): dashboard with KPIs, recent matters, quick access"
```

### Task 21: Matters list page

**Files:**
- Create: `apps/web/src/app/(app)/isler/page.tsx`, `apps/web/src/app/(app)/isler/matters-table.tsx`

- [ ] **Step 1: Write `apps/web/src/app/(app)/isler/matters-table.tsx`**

```tsx
'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useMatters } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search } from 'lucide-react';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const statusLabels: Record<MatterStatusT, string> = {
  draft: 'Taslak',
  intake_in_progress: 'Bilgi toplama',
  in_review: 'İncelemede',
  ready_to_file: 'Sunuma hazır',
  filed: 'Dosyalandı',
  closed: 'Kapalı',
};

export function MattersTable() {
  const matters = useMatters();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!matters.data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return matters.data;
    return matters.data.filter((m) =>
      m.title.toLowerCase().includes(q) || m.domain.toLowerCase().includes(q) || m.workflowType.toLowerCase().includes(q),
    );
  }, [matters.data, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="İş ara…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Button asChild>
          <Link href="/isler/yeni"><Plus className="mr-2 h-4 w-4" /> Yeni iş</Link>
        </Button>
      </div>

      {matters.isLoading && <LoadingSkeleton shape="list" />}
      {matters.isError && <ErrorState code="FETCH_FAILED" message="İşler yüklenemedi." onRetry={() => matters.refetch()} />}
      {matters.data && matters.data.length === 0 && (
        <EmptyState title="Henüz iş yok" description="Yeni bir iş oluşturarak başlayın." />
      )}
      {matters.data && matters.data.length > 0 && (
        <div className="rounded-md border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Başlık</TableHead>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Alan</TableHead>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Durum</TableHead>
                <TableHead className="font-sans text-xs uppercase tracking-wider">Güncellendi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((m) => (
                <TableRow key={m.id} className="cursor-pointer">
                  <TableCell>
                    <Link href={`/isler/${m.id}`} className="block">
                      <p className="font-serif text-sm font-medium">{m.title}</p>
                      <p className="font-sans text-xs text-muted-foreground">{m.workflowType}</p>
                    </Link>
                  </TableCell>
                  <TableCell className="font-sans text-sm">{m.domain}</TableCell>
                  <TableCell><Badge variant="outline">{statusLabels[m.status]}</Badge></TableCell>
                  <TableCell className="font-sans text-xs text-muted-foreground">
                    {new Date(m.updatedAt).toLocaleDateString('tr-TR')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/app/(app)/isler/page.tsx`**

```tsx
import { MattersTable } from './matters-table';

export const metadata = { title: 'İşler' };

export default function MattersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">İşler</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Tüm dilekçe ve dosyalarınız. Bir işe tıklayın.
        </p>
      </div>
      <MattersTable />
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Open `http://localhost:8131/isler`. Expected: title, search input, "Yeni iş" button, table with 4 fixture matters. Search filters live.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/isler
git commit -m "feat(web): matters list with search"
```

### Task 22: Active-route breadcrumb hook

**Files:**
- Create: `apps/web/src/components/app-shell/use-breadcrumbs.ts`

- [ ] **Step 1: Write `apps/web/src/components/app-shell/use-breadcrumbs.ts`**

```tsx
'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import type { Crumb } from './breadcrumb';

const map: Record<string, Crumb> = {
  '/pano': { href: '/pano', label: 'Pano' },
  '/isler': { href: '/isler', label: 'İşler' },
  '/isler/yeni': { href: '/isler/yeni', label: 'Yeni iş' },
  '/kaynak-yonetimi': { href: '/kaynak-yonetimi', label: 'Kaynak Yönetimi' },
  '/ayarlar': { href: '/ayarlar', label: 'Ayarlar' },
  '/api-anahtarlari': { href: '/api-anahtarlari', label: 'API Anahtarları' },
};

export function useBreadcrumbs(): Crumb[] {
  const pathname = usePathname();
  return useMemo(() => {
    const crumbs: Crumb[] = [{ href: '/pano', label: 'Pano' }];
    const segments = pathname.split('/').filter(Boolean);
    let acc = '';
    for (const seg of segments) {
      acc += '/' + seg;
      if (map[acc]) {
        crumbs.push(map[acc]!);
      } else if (acc.startsWith('/isler/')) {
        // dynamic matter id
        if (crumbs.find((c) => c.label === 'İşler') == null) {
          crumbs.push({ href: '/isler', label: 'İşler' });
        }
        crumbs.push({ label: seg.slice(0, 8) + (seg.length > 8 ? '…' : '') });
      } else {
        crumbs.push({ label: seg });
      }
    }
    return crumbs;
  }, [pathname]);
}
```

- [ ] **Step 2: Wire the breadcrumb into the topbar — modify `apps/web/src/components/app-shell/topbar.tsx`**

Replace the topbar to consume the hook:

```tsx
'use client';

import { ModeToggle } from './mode-toggle';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';
import { SearchTrigger } from './search-trigger';
import { Breadcrumb } from './breadcrumb';
import { useBreadcrumbs } from './use-breadcrumbs';

export function Topbar() {
  const crumbs = useBreadcrumbs();
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
      <Breadcrumb items={crumbs} />
      <div className="ml-auto flex items-center gap-2">
        <SearchTrigger />
        <ModeToggle />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
```

- [ ] **Step 3: Update `apps/web/src/app/(app)/layout.tsx` to use the new Topbar signature (no `crumbs` prop)**

The Topbar no longer takes a prop; it computes crumbs from the route. The layout doesn't need to change. Verify the file still imports Topbar correctly.

- [ ] **Step 4: Verify**

Open `http://localhost:8131/pano`. Expected breadcrumb: "Pano / Pano". Open `/isler`: "Pano / İşler". Open `/isler/yeni`: "Pano / İşler / Yeni iş".

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/app-shell/use-breadcrumbs.ts apps/web/src/components/app-shell/topbar.tsx
git commit -m "feat(web): active-route breadcrumb hook"
```

**End of Phase 4.** Navigation works across the app shell; Dashboard shows real fixture data; Matters list is filterable.

---

## Phase 5 — New Matter wizard

### Task 23: Wizard primitives

**Files:**
- Create: `apps/web/src/components/wizard/wizard-shell.tsx`, `apps/web/src/components/wizard/wizard-step.tsx`, `apps/web/src/components/wizard/wizard-nav.tsx`, `apps/web/src/components/wizard/wizard-summary.tsx`, `apps/web/src/components/wizard/index.ts`
- Test: `apps/web/src/test/components/wizard-step.test.tsx`

- [ ] **Step 1: Write `apps/web/src/components/wizard/wizard-shell.tsx`**

```tsx
'use client';

import { useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WizardNav } from './wizard-nav';
import { Progress } from '@/components/ui/progress';
import { useMode } from '@/lib/mode';

export interface WizardStepDef { id: string; title: string; description?: string; render: () => ReactNode; canProceed?: () => boolean }

interface Props {
  steps: WizardStepDef[];
  onComplete: () => Promise<void> | void;
  onCancel?: () => void;
  storageKey: string;
}

const STORAGE_VERSION = 1;

interface Draft { version: number; step: number; data: Record<string, unknown> }

export function WizardShell({ steps, onComplete, onCancel, storageKey }: Props) {
  const { mode } = useMode();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<Record<string, unknown>>({});

  const total = steps.length;
  const progress = ((step + 1) / total) * 100;
  const isLast = step === total - 1;
  const current = steps[step]!;
  const canProceed = current.canProceed ? current.canProceed() : true;

  const handleNext = async () => {
    if (!canProceed) return;
    if (!isLast) {
      setStep((s) => s + 1);
      return;
    }
    setSubmitting(true);
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) localStorage.removeItem(storageKey);
      await onComplete();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div data-density={mode === 'lawyer' ? 'compact' : 'comfortable'} className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between font-sans text-xs text-muted-foreground">
          <span>Adım {step + 1} / {total}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <Progress value={progress} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          className="rounded-lg border border-border bg-card p-6"
        >
          <h2 className="font-serif text-2xl font-semibold tracking-tight">{current.title}</h2>
          {current.description && <p className="mt-1 font-sans text-sm text-muted-foreground">{current.description}</p>}
          <div className="mt-6">{current.render()}</div>
        </motion.div>
      </AnimatePresence>

      <WizardNav
        step={step}
        total={total}
        isLast={isLast}
        canProceed={canProceed}
        submitting={submitting}
        onBack={handleBack}
        onNext={handleNext}
        onCancel={onCancel}
      />
    </div>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/wizard/wizard-nav.tsx`**

```tsx
'use client';

import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  step: number;
  total: number;
  isLast: boolean;
  canProceed: boolean;
  submitting: boolean;
  onBack: () => void;
  onNext: () => void;
  onCancel?: () => void;
}

export function WizardNav({ step, isLast, canProceed, submitting, onBack, onNext, onCancel }: Props) {
  return (
    <div className="flex items-center justify-between font-sans">
      <div className="flex items-center gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            <X className="mr-1 h-4 w-4" /> İptal
          </Button>
        )}
        {step > 0 && (
          <Button type="button" variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Geri
          </Button>
        )}
      </div>
      <Button type="button" size="sm" onClick={onNext} disabled={!canProceed || submitting} data-testid="wizard-next">
        {submitting ? 'Oluşturuluyor…' : isLast ? (<><Check className="mr-1 h-4 w-4" /> Oluştur</>) : (<>İleri <ArrowRight className="ml-1 h-4 w-4" /></>)}
      </Button>
    </div>
  );
}
```

- [ ] **Step 3: Write `apps/web/src/components/wizard/wizard-step.tsx` (testable leaf)**

```tsx
import type { ReactNode } from 'react';

export interface WizardStepProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function WizardStep({ title, description, children }: WizardStepProps) {
  return (
    <div data-testid="wizard-step">
      <h3 className="font-serif text-xl font-semibold">{title}</h3>
      {description && <p className="mt-1 font-sans text-sm text-muted-foreground">{description}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}
```

- [ ] **Step 4: Write `apps/web/src/components/wizard/wizard-summary.tsx`**

```tsx
import type { ReactNode } from 'react';

export function WizardSummary({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-border rounded-md border border-border bg-background">
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-2 gap-3 px-4 py-3 font-sans text-sm">
          <dt className="text-muted-foreground">{it.label}</dt>
          <dd>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
```

- [ ] **Step 5: Write `apps/web/src/components/wizard/index.ts`**

```ts
export { WizardShell } from './wizard-shell';
export { WizardNav } from './wizard-nav';
export { WizardStep } from './wizard-step';
export { WizardSummary } from './wizard-summary';
export type { WizardStepDef } from './wizard-shell';
```

- [ ] **Step 6: Write the test `apps/web/src/test/components/wizard-step.test.tsx`**

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WizardStep } from '@/components/wizard/wizard-step';

describe('WizardStep', () => {
  it('renders title, description, and children', () => {
    render(
      <WizardStep title="Başlık" description="Açıklama metni">
        <p>içerik</p>
      </WizardStep>,
    );
    expect(screen.getByTestId('wizard-step')).toBeInTheDocument();
    expect(screen.getByText('Başlık')).toBeInTheDocument();
    expect(screen.getByText('Açıklama metni')).toBeInTheDocument();
    expect(screen.getByText('içerik')).toBeInTheDocument();
  });
});
```

- [ ] **Step 7: Run the test**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test
```

Expected: 1 new test passing.

- [ ] **Step 8: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/wizard apps/web/src/test/components/wizard-step.test.tsx
git commit -m "feat(web): wizard primitives + step test"
```

### Task 24: Wizard — 4 step bodies + form

**Files:**
- Create: `apps/web/src/app/(app)/isler/yeni/steps.tsx`, `apps/web/src/app/(app)/isler/yeni/wizard-form.tsx`

- [ ] **Step 1: Write `apps/web/src/app/(app)/isler/yeni/steps.tsx`**

```tsx
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { WizardFormData } from './wizard-form';

const workflows = [
  { value: 'is-akdi-feshi', label: 'İş akdi feshi' },
  { value: 'kira-tahliye', label: 'Kira tahliye' },
  { value: 'tuketici-sikayeti', label: 'Tüketici şikayeti' },
  { value: 'idari-itiraz', label: 'İdari itiraz' },
  { value: 'cimer', label: 'CİMER başvurusu' },
];

const domains: Record<string, string> = {
  'is-akdi-feshi': 'is-hukuku',
  'kira-tahliye': 'borclar-hukuku',
  'tuketici-sikayeti': 'tuketici-hukuku',
  'idari-itiraz': 'idare-hukuku',
  cimer: 'idare-hukuku',
};

export function StepBasics({ data, set }: { data: WizardFormData; set: (next: Partial<WizardFormData>) => void }) {
  return (
    <div className="space-y-4 font-sans">
      <div className="space-y-1.5">
        <Label htmlFor="title">İşin başlığı</Label>
        <Input id="title" value={data.title} onChange={(e) => set({ title: e.target.value })} placeholder="Örn: İş akdi feshi — işe iade" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="workflow">İş akışı</Label>
        <Select value={data.workflowType} onValueChange={(v) => set({ workflowType: v, domain: domains[v] ?? '' })}>
          <SelectTrigger id="workflow"><SelectValue placeholder="Seçiniz" /></SelectTrigger>
          <SelectContent>
            {workflows.map((w) => <SelectItem key={w.value} value={w.value}>{w.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function StepParties({ data, set }: { data: WizardFormData; set: (next: Partial<WizardFormData>) => void }) {
  return (
    <div className="space-y-4 font-sans">
      <div className="space-y-1.5">
        <Label htmlFor="pname">Siz / müvekkil</Label>
        <Input id="pname" value={data.partyName} onChange={(e) => set({ partyName: e.target.value })} placeholder="Ad soyad" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pcontact">İletişim (opsiyonel)</Label>
        <Input id="pcontact" value={data.partyContact} onChange={(e) => set({ partyContact: e.target.value })} placeholder="E-posta veya telefon" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pother">Karşı taraf</Label>
        <Input id="pother" value={data.opponentName} onChange={(e) => set({ opponentName: e.target.value })} placeholder="Ad soyad veya kurum" />
      </div>
    </div>
  );
}

export function StepFacts({ data, set }: { data: WizardFormData; set: (next: Partial<WizardFormData>) => void }) {
  return (
    <div className="space-y-4 font-sans">
      <div className="space-y-1.5">
        <Label htmlFor="summary">Olayın özeti</Label>
        <Textarea id="summary" rows={6} value={data.summary} onChange={(e) => set({ summary: e.target.value })} placeholder="Kısaca ne oldu?" />
      </div>
      <p className="font-sans text-xs text-muted-foreground">
        Bu özet ajan tarafından yapılandırılmış alanlara ayrılır. İsterseniz daha sonra düzenleyebilirsiniz.
      </p>
    </div>
  );
}

export { domains };
```

- [ ] **Step 2: Write `apps/web/src/app/(app)/isler/yeni/wizard-form.tsx`**

```tsx
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { WizardShell, type WizardStepDef, WizardSummary } from '@/components/wizard';
import { matters } from '@/lib/api';
import { useMode } from '@/lib/mode';
import { strings } from '@/lib/i18n/strings';
import { StepBasics, StepParties, StepFacts, domains } from './steps';

export interface WizardFormData {
  title: string;
  workflowType: string;
  domain: string;
  partyName: string;
  partyContact: string;
  opponentName: string;
  summary: string;
}

const empty: WizardFormData = { title: '', workflowType: '', domain: '', partyName: '', partyContact: '', opponentName: '', summary: '' };

const STORAGE_KEY = 'hukukos.wizard.matter';

export function WizardForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const { isLawyer } = useMode();
  const [data, setData] = useState<WizardFormData>(empty);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try { setData({ ...empty, ...(JSON.parse(raw) as Partial<WizardFormData>) }); } catch { /* ignore */ }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, hydrated]);

  const set = useCallback((next: Partial<WizardFormData>) => setData((d) => ({ ...d, ...next })), []);

  const mutation = useMutation({
    mutationFn: (input: Parameters<typeof matters.create>[0]) => matters.create(input),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['matters'] });
      localStorage.removeItem(STORAGE_KEY);
      toast.success('İş oluşturuldu', { description: created.title });
      router.push(`/isler/${created.id}`);
    },
    onError: () => toast.error('İş oluşturulamadı', { description: 'Lütfen tekrar deneyin.' }),
  });

  const steps: WizardStepDef[] = useMemo(() => {
    const step1Title = isLawyer ? strings.wizardStep1Lawyer : strings.wizardStep1Citizen;
    return [
      {
        id: 'basics',
        title: step1Title,
        description: 'İşinizin temel bilgileri.',
        canProceed: () => Boolean(data.title && data.workflowType),
        render: () => <StepBasics data={data} set={set} />,
      },
      {
        id: 'parties',
        title: 'Taraflar',
        description: 'Siz (veya müvekkiliniz) ve karşı taraf.',
        canProceed: () => Boolean(data.partyName && data.opponentName),
        render: () => <StepParties data={data} set={set} />,
      },
      {
        id: 'facts',
        title: 'Olayın özeti',
        description: 'Ne oldu, ne zaman oldu?',
        canProceed: () => data.summary.trim().length >= 20,
        render: () => <StepFacts data={data} set={set} />,
      },
      {
        id: 'review',
        title: 'Gözden geçir',
        description: 'Bilgileri kontrol edin ve işi oluşturun.',
        canProceed: () => true,
        render: () => (
          <WizardSummary
            items={[
              { label: 'Başlık', value: data.title || '—' },
              { label: 'İş akışı', value: data.workflowType || '—' },
              { label: 'Alan', value: data.domain || '—' },
              { label: 'Müvekkil', value: data.partyName || '—' },
              { label: 'Karşı taraf', value: data.opponentName || '—' },
              { label: 'Özet', value: <span className="line-clamp-3">{data.summary || '—'}</span> },
            ]}
          />
        ),
      },
    ];
  }, [data, isLawyer, set]);

  return (
    <WizardShell
      steps={steps}
      storageKey={STORAGE_KEY}
      onCancel={() => { localStorage.removeItem(STORAGE_KEY); router.push('/isler'); }}
      onComplete={async () => {
        await mutation.mutateAsync({
          title: data.title,
          workflowType: data.workflowType,
          domain: data.domain || domains[data.workflowType] || 'diger',
          parties: [
            { id: 'p_client', name: data.partyName, role: 'plaintiff', isOurClient: true, contact: data.partyContact || undefined },
            { id: 'p_opp', name: data.opponentName, role: 'defendant', isOurClient: false },
          ],
          facts: data.summary ? [{ key: 'olay_ozeti', value: data.summary }] : [],
        });
      }}
    />
  );
}
```

### Task 25: Wizard page

**Files:**
- Create: `apps/web/src/app/(app)/isler/yeni/page.tsx`

- [ ] **Step 1: Write `apps/web/src/app/(app)/isler/yeni/page.tsx`**

```tsx
import { WizardForm } from './wizard-form';

export const metadata = { title: 'Yeni iş' };

export default function NewMatterPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Yeni iş</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Birkaç adımda işinizi oluşturun. Taslak otomatik kaydedilir.
        </p>
      </div>
      <WizardForm />
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Open `http://localhost:8131/isler/yeni`. Expected: 4-step wizard. Fill basics → next → parties → facts (≥20 chars) → review → submit. After submit, redirect to `/isler/[id]`. The 404 is expected (workspace comes in Phase 6). The created matter shows up in the Dashboard.

- [ ] **Step 3: Verify localStorage draft persistence**

Refresh the wizard mid-way. Expected: form fields are restored from `localStorage["hukukos.wizard.matter"]`. Click "İptal" → draft is cleared.

- [ ] **Step 4: Verify mode toggle changes wizard language**

Switch to lawyer mode in the topbar. Expected: step 1 title changes from "Ne yapmak istiyorsunuz?" to "Dava türü". The wizard's outer density switches to compact.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/isler/yeni
git commit -m "feat(web): new matter wizard (4 steps, citizen/lawyer, draft persistence)"
```

### Task 26: Typecheck + lint pass

- [ ] **Step 1: Run typecheck and fix any errors**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web typecheck
pnpm --filter @hukukos/web lint
```

Fix any reported issues inline. Common ones:
- shadcn components may import from `lucide-react` paths that need adjustment
- React 19 may require explicit `useForm` types
- `next lint` may want a config; create `apps/web/.eslintrc.json` if needed:

```json
{ "extends": "next/core-web-vitals" }
```

- [ ] **Step 2: Commit fixes (if any)**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web
git commit -m "chore(web): typecheck + lint fixes after wizard"
```

**End of Phase 5.** End-to-end matter creation works: wizard → mock API → redirect. Drafts persist. Mode toggles copy.

---

## Phase 6 — Matter workspace shell

### Task 27: Matter nav + agent panel + workspace header

**Files:**
- Create: `apps/web/src/components/workspace/matter-nav.tsx`, `apps/web/src/components/workspace/agent-panel.tsx`, `apps/web/src/components/workspace/workspace-header.tsx`, `apps/web/src/components/workspace/index.ts`

- [ ] **Step 1: Write `apps/web/src/components/workspace/matter-nav.tsx`**

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Folder, History, Layers, Settings2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMode } from '@/lib/mode';
import { useDocumentsForMatter } from '@/lib/hooks';
import { Badge } from '@/components/ui/badge';

interface Props { matterId: string }

export function MatterNav({ matterId }: Props) {
  const pathname = usePathname();
  const { isLawyer } = useMode();
  const docs = useDocumentsForMatter(matterId);

  const items = [
    { href: `/isler/${matterId}`, label: 'Genel', icon: Layers },
    { href: `/isler/${matterId}/akis`, label: 'Ajan akışı', icon: History },
    { href: `/isler/${matterId}/kaynaklar`, label: 'Kaynaklar', icon: Folder },
  ];

  return (
    <nav aria-label="İş navigasyonu" className="flex h-full w-60 shrink-0 flex-col border-r border-border bg-card p-3 font-sans text-sm">
      <p className="px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">Bölümler</p>
      <ul className="space-y-0.5">
        {items.map((it) => {
          const active = pathname === it.href;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                data-active={active}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1.5 text-foreground/80 hover:bg-muted',
                  active && 'bg-muted font-medium text-foreground',
                )}
              >
                <it.icon className="h-4 w-4" aria-hidden />
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">Belgeler</p>
      <ul className="space-y-0.5">
        {docs.data?.map((d) => (
          <li key={d.id}>
            <Link
              href={`/isler/${matterId}/belge/${d.id}`}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-foreground/80 hover:bg-muted"
            >
              <FileText className="h-4 w-4" aria-hidden />
              <span className="flex-1 truncate">{d.title}</span>
              <Badge variant="outline" className="font-mono text-[10px]">v{d.version}</Badge>
            </Link>
          </li>
        ))}
      </ul>

      {isLawyer && (
        <>
          <p className="mt-4 px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">Şablon</p>
          <Link
            href={`/isler/${matterId}`}
            className="flex items-center gap-2 rounded-md border border-dashed border-border px-2 py-2 text-foreground/70 hover:bg-muted"
          >
            <Settings2 className="h-4 w-4" aria-hidden />
            <span className="flex-1 truncate text-xs">Şablon seç / farkı gör</span>
          </Link>
        </>
      )}
    </nav>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/workspace/agent-panel.tsx`**

```tsx
'use client';

import { CheckCircle2, FileQuestion, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useMode } from '@/lib/mode';
import { strings } from '@/lib/i18n/strings';
import { useAgentRunsForMatter } from '@/lib/hooks';

interface Props { matterId: string }

export function AgentPanel({ matterId }: Props) {
  const { isCitizen, isLawyer } = useMode();
  const runs = useAgentRunsForMatter(matterId);
  const activeRun = runs.data?.find((r) => r.status === 'running');
  const completedSteps = activeRun?.steps.filter((s) => s.status === 'complete').length ?? 0;
  const totalSteps = activeRun?.steps.length ?? 0;
  const progress = totalSteps ? (completedSteps / totalSteps) * 100 : 0;

  return (
    <aside aria-label="Ajan paneli" className="flex h-full w-80 shrink-0 flex-col gap-4 border-l border-border bg-card p-4 font-sans text-sm">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2 text-primary">
            <Sparkles className="h-4 w-4" aria-hidden />
            <CardTitle className="text-base">Ajan durumu</CardTitle>
          </div>
          <CardDescription>
            {activeRun ? 'Ajan şu anda çalışıyor.' : 'Aktif bir çalışma yok.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeRun ? (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Tamamlanan adım</span>
                <span>{completedSteps} / {totalSteps}</span>
              </div>
              <Progress value={progress} />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Yeni bir çalışma başlatmak için aşağıdaki adımları izleyin.</p>
          )}
          <Button asChild className="mt-4 w-full" size="sm">
            <a href={`/isler/${matterId}/akis`}>Akışı aç</a>
          </Button>
        </CardContent>
      </Card>

      {isCitizen && (
        <Card className="border-accent/50 bg-accent/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{strings.whatYouNeedToPrepare}</CardTitle>
            <CardDescription>İlerlemek için bunlar gerekli olabilir.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Checklist label="İş sözleşmesi veya yazılı bildirim" />
            <Checklist label="İhbar süresi hesabı" />
            <Checklist label="Varsa yazışmalar / e-postalar" />
          </CardContent>
        </Card>
      )}

      {isLawyer && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{strings.missingInformation}</CardTitle>
            <CardDescription>2 madde bekliyor.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-xs">
              <li>· İhbar ödemesi makbuzu</li>
              <li>· SGK kayıtları</li>
            </ul>
          </CardContent>
        </Card>
      )}

      <p className="mt-auto rounded-md bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
        {isCitizen ? strings.citizenDisclaimer : strings.lawyerDisclaimer}
      </p>
    </aside>
  );
}

function Checklist({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded border border-border bg-background px-2 py-1.5">
      <FileQuestion className="h-4 w-4 text-muted-foreground" aria-hidden />
      <span className="flex-1">{label}</span>
      <CheckCircle2 className="h-4 w-4 text-muted-foreground/40" aria-hidden />
    </div>
  );
}
```

- [ ] **Step 3: Write `apps/web/src/components/workspace/workspace-header.tsx`**

```tsx
'use client';

import { MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useMatter } from '@/lib/hooks';
import { ModeToggle } from '@/components/app-shell/mode-toggle';
import type { MatterStatusT } from '@/lib/api/schemas/matter';

const statusLabels: Record<MatterStatusT, string> = {
  draft: 'Taslak',
  intake_in_progress: 'Bilgi toplama',
  in_review: 'İncelemede',
  ready_to_file: 'Sunuma hazır',
  filed: 'Dosyalandı',
  closed: 'Kapalı',
};

export function WorkspaceHeader({ matterId }: { matterId: string }) {
  const matter = useMatter(matterId);

  if (matter.isLoading) {
    return <div className="h-14 border-b border-border bg-background" />;
  }
  if (matter.isError || !matter.data) {
    return <div className="h-14 border-b border-border bg-background" />;
  }

  return (
    <div className="flex h-14 items-center gap-3 border-b border-border bg-background px-4">
      <div className="min-w-0">
        <p className="truncate font-serif text-base font-semibold">{matter.data.title}</p>
        <p className="font-sans text-xs text-muted-foreground">{matter.data.workflowType}</p>
      </div>
      <Badge variant="outline">{statusLabels[matter.data.status]}</Badge>
      <div className="ml-auto flex items-center gap-2">
        <ModeToggle />
        <Button variant="ghost" size="icon" aria-label="Diğer">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Write `apps/web/src/components/workspace/index.ts`**

```ts
export { MatterNav } from './matter-nav';
export { AgentPanel } from './agent-panel';
export { WorkspaceHeader } from './workspace-header';
export { TimelineDrawer } from './timeline-drawer';
```

### Task 28: Timeline drawer + step types

**Files:**
- Create: `apps/web/src/components/workspace/timeline-drawer.tsx`, `apps/web/src/components/timeline/timeline-step.tsx`, `apps/web/src/components/timeline/timeline-step-list.tsx`, `apps/web/src/components/timeline/step-status-icon.tsx`, `apps/web/src/components/timeline/step-type-icon.tsx`, `apps/web/src/components/timeline/index.ts`

- [ ] **Step 1: Write `apps/web/src/components/timeline/step-status-icon.tsx`**

```tsx
import { AlertCircle, CheckCircle2, CircleDashed, Loader2, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StepStatusT } from '@/lib/api/schemas/agent-run';

const styles: Record<StepStatusT, { color: string; bg: string }> = {
  pending: { color: 'text-muted-foreground', bg: 'bg-muted' },
  running: { color: 'text-primary', bg: 'bg-primary/10' },
  complete: { color: 'text-success', bg: 'bg-success/10' },
  needs_input: { color: 'text-warning', bg: 'bg-warning/10' },
  error: { color: 'text-destructive', bg: 'bg-destructive/10' },
};

export function StepStatusIcon({ status }: { status: StepStatusT }) {
  const s = styles[status];
  if (status === 'running') return <Loader2 className={cn('h-4 w-4 animate-spin', s.color)} aria-label="Çalışıyor" />;
  if (status === 'complete') return <CheckCircle2 className={cn('h-4 w-4', s.color)} aria-label="Tamamlandı" />;
  if (status === 'needs_input') return <UserCheck className={cn('h-4 w-4', s.color)} aria-label="Onayınız bekleniyor" />;
  if (status === 'error') return <AlertCircle className={cn('h-4 w-4', s.color)} aria-label="Hata" />;
  return <CircleDashed className={cn('h-4 w-4', s.color)} aria-label="Bekliyor" />;
}
```

- [ ] **Step 2: Write `apps/web/src/components/timeline/step-type-icon.tsx`**

```tsx
import { BookOpen, ClipboardCheck, FileText, ListChecks, PenLine, Sparkles, Workflow } from 'lucide-react';
import type { StepTypeT } from '@/lib/api/schemas/agent-run';

const map: Record<StepTypeT, React.ComponentType<{ className?: string }>> = {
  intake: Sparkles,
  classify: Workflow,
  retrieve_sources: BookOpen,
  checklist: ListChecks,
  draft: PenLine,
  review_citations: ClipboardCheck,
  finalize: FileText,
};

export function StepTypeIcon({ type, className }: { type: StepTypeT; className?: string }) {
  const Icon = map[type];
  return <Icon className={className ?? 'h-3.5 w-3.5'} aria-hidden />;
}
```

- [ ] **Step 3: Write `apps/web/src/components/timeline/timeline-step.tsx`**

```tsx
import { StepStatusIcon } from './step-status-icon';
import { StepTypeIcon } from './step-type-icon';
import { cn } from '@/lib/utils';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

export function TimelineStep({ step, onClick, active }: { step: AgentStepT; onClick?: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={`timeline-step-${step.id}`}
      data-active={active}
      data-status={step.status}
      className={cn(
        'flex w-full items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-left font-sans text-sm transition-colors hover:bg-muted',
        active && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
      )}
    >
      <span className="rounded bg-muted p-1 text-muted-foreground"><StepTypeIcon type={step.type} /></span>
      <span className="flex-1 truncate">{step.name}</span>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <StepStatusIcon status={step.status} />
        {step.durationMs && <span className="font-mono">{(step.durationMs / 1000).toFixed(1)}s</span>}
      </span>
    </button>
  );
}
```

- [ ] **Step 4: Write `apps/web/src/components/timeline/timeline-step-list.tsx`**

```tsx
import { TimelineStep } from './timeline-step';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

interface Props {
  steps: AgentStepT[];
  onSelect?: (id: string) => void;
  activeId?: string;
}

export function TimelineStepList({ steps, onSelect, activeId }: Props) {
  return (
    <ol className="space-y-1.5">
      {steps.map((s) => (
        <li key={s.id}>
          <TimelineStep step={s} active={activeId === s.id} onClick={() => onSelect?.(s.id)} />
        </li>
      ))}
    </ol>
  );
}
```

- [ ] **Step 5: Write `apps/web/src/components/timeline/index.ts`**

```ts
export { TimelineStep } from './timeline-step';
export { TimelineStepList } from './timeline-step-list';
export { StepStatusIcon } from './step-status-icon';
export { StepTypeIcon } from './step-type-icon';
```

- [ ] **Step 6: Write `apps/web/src/components/workspace/timeline-drawer.tsx`**

```tsx
'use client';

import { useState } from 'react';
import { ChevronUp, History } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TimelineStepList } from '@/components/timeline';
import { Button } from '@/components/ui/button';
import { useAgentRunsForMatter } from '@/lib/hooks';

export function TimelineDrawer({ matterId }: { matterId: string }) {
  const [open, setOpen] = useState(true);
  const runs = useAgentRunsForMatter(matterId);
  const activeRun = runs.data?.find((r) => r.status === 'running' || r.status === 'complete');
  const steps = activeRun?.steps ?? [];

  return (
    <div className="border-t border-border bg-card" data-testid="timeline-drawer">
      <div className="flex h-11 items-center gap-2 px-4">
        <History className="h-4 w-4 text-muted-foreground" aria-hidden />
        <span className="font-sans text-xs uppercase tracking-wider text-muted-foreground">Ajan zaman çizelgesi</span>
        <span className="font-sans text-xs text-muted-foreground">· {steps.length} adım</span>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setOpen((o) => !o)}>
          {open ? 'Gizle' : 'Göster'}
          <motion.span animate={{ rotate: open ? 0 : 180 }} transition={{ duration: 0.18 }} className="ml-1">
            <ChevronUp className="h-3.5 w-3.5" />
          </motion.span>
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {steps.length === 0 ? (
                <p className="font-sans text-xs text-muted-foreground">Henüz bir ajan çalışması yok.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  <TimelineStepList steps={steps} />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

### Task 29: Workspace layout + overview tab

**Files:**
- Create: `apps/web/src/app/(app)/isler/[matterId]/layout.tsx`, `apps/web/src/app/(app)/isler/[matterId]/page.tsx`

- [ ] **Step 1: Write `apps/web/src/app/(app)/isler/[matterId]/layout.tsx`**

```tsx
import { MatterNav } from '@/components/workspace/matter-nav';
import { AgentPanel } from '@/components/workspace/agent-panel';
import { TimelineDrawer } from '@/components/workspace/timeline-drawer';
import { WorkspaceHeader } from '@/components/workspace/workspace-header';

export default function MatterLayout({ children, params }: { children: React.ReactNode; params: { matterId: string } }) {
  return (
    <div className="-mx-4 -my-6 flex h-[calc(100vh-3.5rem)] flex-col md:-mx-8 md:-my-8">
      <WorkspaceHeader matterId={params.matterId} />
      <div className="flex min-h-0 flex-1">
        <MatterNav matterId={params.matterId} />
        <main id="main" className="flex-1 overflow-auto px-4 py-6 md:px-8">
          {children}
        </main>
        <AgentPanel matterId={params.matterId} />
      </div>
      <TimelineDrawer matterId={params.matterId} />
    </div>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/app/(app)/isler/[matterId]/page.tsx` (workspace overview)**

```tsx
'use client';

import Link from 'next/link';
import { useMatter, useDocumentsForMatter, useCitationsForMatter, useAgentRunsForMatter } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, Folder, History, Sparkles, ArrowRight } from 'lucide-react';
import { strings } from '@/lib/i18n/strings';
import { useMode } from '@/lib/mode';

export default function WorkspaceOverviewPage({ params }: { params: { matterId: string } }) {
  const matter = useMatter(params.matterId);
  const docs = useDocumentsForMatter(params.matterId);
  const citations = useCitationsForMatter(params.matterId);
  const runs = useAgentRunsForMatter(params.matterId);
  const { isLawyer, isCitizen } = useMode();

  if (matter.isLoading) return <LoadingSkeleton shape="detail" />;
  if (matter.isError || !matter.data) return <ErrorState code="NOT_FOUND" message="İş bulunamadı." />;

  const m = matter.data;
  const activeRun = runs.data?.find((r) => r.status === 'running');
  const totalCitations = citations.data?.reduce((acc, g) => acc + g.citations.length, 0) ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Genel</h1>
        {m.summary && <p className="mt-2 max-w-2xl text-pretty text-muted-foreground">{m.summary}</p>}
      </div>

      {activeRun && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" aria-hidden />
              <CardTitle className="text-base">Ajan şu anda çalışıyor</CardTitle>
            </div>
            <Button asChild size="sm" variant="ghost">
              <Link href={`/isler/${m.id}/akis`}>Akışı aç <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            <p className="font-sans text-sm">
              {activeRun.steps.filter((s) => s.status === 'complete').length} / {activeRun.steps.length} adım tamamlandı.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Belgeler</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl font-serif">
              <FileText className="h-5 w-5 text-muted-foreground" />
              {docs.data?.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {docs.data && docs.data.length > 0 ? (
              <ul className="space-y-1 font-sans text-sm">
                {docs.data.slice(0, 3).map((d) => (
                  <li key={d.id} className="flex items-center justify-between">
                    <Link href={`/isler/${m.id}/belge/${d.id}`} className="truncate hover:underline">{d.title}</Link>
                    <Badge variant="outline" className="font-mono text-[10px]">v{d.version}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Henüz belge yok" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Alıntılar</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl font-serif">
              <Folder className="h-5 w-5 text-muted-foreground" />
              {totalCitations}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-sans text-sm text-muted-foreground">
              {citations.data && citations.data.length > 0
                ? `${citations.data.length} kaynaktan`
                : 'Henüz kaynak eklenmedi'}
            </p>
            <Button asChild size="sm" variant="ghost" className="mt-2">
              <Link href={`/isler/${m.id}/kaynaklar`}>Kaynaklar <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>İşlemler</CardDescription>
            <CardTitle className="flex items-center gap-2 text-2xl font-serif">
              <History className="h-5 w-5 text-muted-foreground" />
              {runs.data?.length ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-sans text-sm text-muted-foreground">
              {isLawyer ? 'Avukat gözden geçirme modu' : isCitizen ? strings.whatYouNeedToPrepare : ''}
            </p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 font-serif text-lg font-semibold">Taraflar</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {m.parties.map((p) => (
            <Card key={p.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{p.name}</CardTitle>
                <CardDescription>
                  {p.isOurClient ? 'Müvekkil' : 'Karşı taraf'} · {p.role}
                </CardDescription>
              </CardHeader>
              {p.contact && (
                <CardContent>
                  <p className="font-mono text-xs text-muted-foreground">{p.contact}</p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Open `http://localhost:8131/isler/mat_01HWIS_AKDI`. Expected: 3-column workspace, header with title + status, sidebar with sections + documents, agent panel on the right with progress, timeline drawer at the bottom showing 7 steps. Switch to lawyer mode → "Şablon" section appears in the matter nav. Switch to citizen mode → "Hazırlamanız gerekenler" card appears in the agent panel.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/isler/[matterId] apps/web/src/components/workspace apps/web/src/components/timeline
git commit -m "feat(web): matter workspace shell (3-column, mode-aware, timeline drawer)"
```

**End of Phase 6.** Workspace skeleton is real: 3 columns, header, mode toggle changes layout density and sidebar contents.

---

## Phase 7 — Agent timeline (full page + tested)

### Task 30: Agent run timeline full page

**Files:**
- Create: `apps/web/src/app/(app)/isler/[matterId]/akis/page.tsx`

- [ ] **Step 1: Write `apps/web/src/app/(app)/isler/[matterId]/akis/page.tsx`**

```tsx
'use client';

import { useAgentRunsForMatter, useAgentRun } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { TimelineStepList } from '@/components/timeline';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { agentRuns } from '@/lib/api';
import { toast } from 'sonner';

export default function AgentRunPage({ params }: { params: { matterId: string } }) {
  const runs = useAgentRunsForMatter(params.matterId);
  const active = runs.data?.find((r) => r.status === 'running') ?? runs.data?.[0];
  const detail = useAgentRun(active?.id);
  const [selected, setSelected] = useState<string | undefined>();
  const qc = useQueryClient();
  const advance = useMutation({
    mutationFn: ({ stepId, action }: { stepId: string; action: 'approve' | 'reject' | 'edit' | 'skip' }) =>
      agentRuns.advance(active!.id, { stepId, action }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['agent-run', active!.id] });
      qc.invalidateQueries({ queryKey: ['agent-runs', 'matter', params.matterId] });
      toast.success('Adım güncellendi');
    },
  });

  if (runs.isLoading) return <LoadingSkeleton shape="detail" />;
  if (runs.isError) return <ErrorState code="FETCH_FAILED" message="Ajan çalışmaları yüklenemedi." />;
  if (!detail.data) return <EmptyState title="Ajan çalışması yok" description="Bu iş için henüz bir ajan çalışması başlatılmadı." />;

  const run = detail.data;
  const selectedStep = run.steps.find((s) => s.id === selected) ?? run.steps.find((s) => s.status === 'running');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Ajan akışı</h1>
          <p className="mt-1 font-sans text-sm text-muted-foreground">
            Ajanın adım adım ne yaptığını buradan izleyebilirsiniz.
          </p>
        </div>
        <Badge variant="outline" className="font-mono">{run.id}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Adımlar</CardTitle>
            <CardDescription>Tamamlanmış, çalışan ve bekleyen adımlar.</CardDescription>
          </CardHeader>
          <CardContent>
            <TimelineStepList steps={run.steps} activeId={selectedStep?.id} onSelect={setSelected} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Adım detayı</CardTitle>
            <CardDescription>{selectedStep?.name ?? 'Detay görüntülemek için bir adım seçin'}</CardDescription>
          </CardHeader>
          <CardContent>
            {selectedStep ? (
              <div className="space-y-3 font-sans text-sm">
                <p>{selectedStep.summary}</p>
                {selectedStep.tokenEstimate && (
                  <p className="font-mono text-xs text-muted-foreground">~{selectedStep.tokenEstimate} token</p>
                )}
                {selectedStep.toolCalls && selectedStep.toolCalls.length > 0 && (
                  <details>
                    <summary className="cursor-pointer text-xs text-muted-foreground">{selectedStep.toolCalls.length} araç çağrısı</summary>
                    <ul className="mt-2 space-y-1 font-mono text-xs">
                      {selectedStep.toolCalls.map((tc, i) => <li key={i}>· {tc.tool}</li>)}
                    </ul>
                  </details>
                )}
                {selectedStep.status === 'needs_input' && (
                  <div className="flex gap-2 pt-2">
                    <Button size="sm" onClick={() => advance.mutate({ stepId: selectedStep.id, action: 'approve' })}>Onayla</Button>
                    <Button size="sm" variant="secondary" onClick={() => advance.mutate({ stepId: selectedStep.id, action: 'skip' })}>Atla</Button>
                  </div>
                )}
              </div>
            ) : (
              <p className="font-sans text-sm text-muted-foreground">Henüz bir adım seçilmedi.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Open `http://localhost:8131/isler/mat_01HWIS_AKDI/akis`. Expected: list of 7 steps on the left, step detail on the right. The MSW scripted run advances steps every 1.4s — `useAgentRun` polls every 2s. Within ~12 seconds, all steps become `complete`.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/isler/[matterId]/akis
git commit -m "feat(web): full agent run timeline page with step detail"
```

### Task 31: Timeline component test

**Files:**
- Create: `apps/web/src/test/components/timeline-step.test.tsx`

- [ ] **Step 1: Write the test**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TimelineStep } from '@/components/timeline/timeline-step';
import type { AgentStepT } from '@/lib/api/schemas/agent-run';

const baseStep: AgentStepT = {
  id: 's1',
  type: 'draft',
  status: 'complete',
  name: 'Taslak oluşturma',
  summary: 'Dilekçe bölümleri üretildi.',
  durationMs: 2400,
};

describe('TimelineStep', () => {
  it('renders the step name and data attributes', () => {
    render(<TimelineStep step={baseStep} />);
    const el = screen.getByTestId('timeline-step-s1');
    expect(el).toHaveAttribute('data-status', 'complete');
    expect(el).toHaveTextContent('Taslak oluşturma');
  });

  it('shows duration in seconds when present', () => {
    render(<TimelineStep step={baseStep} />);
    expect(screen.getByText('2.4s')).toBeInTheDocument();
  });

  it('invokes onClick when clicked', () => {
    const onClick = vi.fn();
    render(<TimelineStep step={baseStep} onClick={onClick} />);
    fireEvent.click(screen.getByTestId('timeline-step-s1'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test
```

Expected: 3 new tests passing.

- [ ] **Step 3: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/test/components/timeline-step.test.tsx
git commit -m "test(web): timeline step component"
```

**End of Phase 7.** The agent timeline animates on the workspace and on its full page; live polling works through MSW.

---

## Phase 8 — Citations, document preview, placeholder pages

### Task 32: Citation components

**Files:**
- Create: `apps/web/src/components/citations/*.tsx`, `apps/web/src/components/citations/index.ts`
- Test: `apps/web/src/test/components/citation-sidebar.test.tsx`

- [ ] **Step 1: Write `apps/web/src/components/citations/confidence-pill.tsx`**

```tsx
import { cn } from '@/lib/utils';
import type { ConfidenceT } from '@/lib/api/schemas/citation';

const styles: Record<ConfidenceT, string> = {
  high: 'bg-success/10 text-success',
  medium: 'bg-warning/10 text-warning',
  low: 'bg-muted text-muted-foreground',
};

const labels: Record<ConfidenceT, string> = {
  high: 'Yüksek',
  medium: 'Orta',
  low: 'Düşük',
};

export function ConfidencePill({ confidence }: { confidence: ConfidenceT }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[10px] font-medium', styles[confidence])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" /> {labels[confidence]}
    </span>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/citations/citation-card.tsx`**

```tsx
'use client';

import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfidencePill } from './confidence-pill';
import { cn } from '@/lib/utils';
import type { CitationT } from '@/lib/api/schemas/citation';

interface Props {
  citation: CitationT;
  onJumpToDocument?: (anchor: string) => void;
  active?: boolean;
}

export function CitationCard({ citation, onJumpToDocument, active }: Props) {
  return (
    <article
      data-testid={`citation-${citation.id}`}
      data-active={active}
      className={cn(
        'rounded-md border border-border bg-background p-3 transition-colors',
        active && 'border-primary/40 bg-primary/5',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-[11px] text-muted-foreground">{citation.reference}</p>
        <ConfidencePill confidence={citation.confidence} />
      </div>
      <blockquote className="mt-2 border-l-2 border-primary/40 pl-3 font-serif text-sm text-foreground/90">
        {citation.excerpt}
      </blockquote>
      <div className="mt-3 flex items-center gap-2">
        {citation.documentAnchor && onJumpToDocument && (
          <Button size="sm" variant="secondary" onClick={() => onJumpToDocument(citation.documentAnchor!)}>
            <FileText className="mr-1 h-3 w-3" /> Belgeye git
          </Button>
        )}
        {citation.url && (
          <Button asChild size="sm" variant="ghost">
            <a href={citation.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1 h-3 w-3" /> Kaynağı aç
            </a>
          </Button>
        )}
      </div>
    </article>
  );
}
```

- [ ] **Step 3: Write `apps/web/src/components/citations/citation-group.tsx`**

```tsx
import { CitationCard } from './citation-card';
import type { CitationGroupT } from '@/lib/api/schemas/citation';

interface Props {
  group: CitationGroupT;
  onJumpToDocument?: (anchor: string) => void;
  activeCitationId?: string;
}

export function CitationGroup({ group, onJumpToDocument, activeCitationId }: Props) {
  return (
    <section className="space-y-2">
      <h3 className="font-serif text-sm font-semibold">{group.sourceTitle}</h3>
      <div className="space-y-2">
        {group.citations.map((c) => (
          <CitationCard
            key={c.id}
            citation={c}
            onJumpToDocument={onJumpToDocument}
            active={c.id === activeCitationId}
          />
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Write `apps/web/src/components/citations/citation-sidebar.tsx`**

```tsx
'use client';

import { useState } from 'react';
import { useCitationsForMatter } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { CitationGroup } from './citation-group';
import { Library } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  matterId: string;
  onJumpToDocument?: (anchor: string) => void;
  activeCitationId?: string;
  className?: string;
}

export function CitationSidebar({ matterId, onJumpToDocument, activeCitationId, className }: Props) {
  const citations = useCitationsForMatter(matterId);
  const [filter, setFilter] = useState('');

  if (citations.isLoading) return <LoadingSkeleton shape="list" className={className} />;
  if (citations.isError) return <ErrorState code="FETCH_FAILED" message="Alıntılar yüklenemedi." className={className} />;
  if (!citations.data || citations.data.length === 0) {
    return <EmptyState icon={<Library className="h-8 w-8" />} title="Henüz alıntı yok" description="Bu iş için kaynak eklenmedi." className={className} />;
  }

  const filtered = filter
    ? citations.data
        .map((g) => ({ ...g, citations: g.citations.filter((c) => c.reference.toLowerCase().includes(filter.toLowerCase()) || c.excerpt.toLowerCase().includes(filter.toLowerCase())) }))
        .filter((g) => g.citations.length > 0)
    : citations.data;

  return (
    <aside className={cn('flex h-full flex-col gap-3', className)}>
      <input
        type="search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Alıntılarda ara…"
        className="h-9 w-full rounded-md border border-border bg-background px-3 font-sans text-sm placeholder:text-muted-foreground"
        aria-label="Alıntılarda ara"
      />
      {filtered.length === 0 ? (
        <p className="font-sans text-sm text-muted-foreground">Eşleşen alıntı yok.</p>
      ) : (
        <div className="space-y-5 overflow-auto pr-1">
          {filtered.map((g) => (
            <CitationGroup key={g.sourceId} group={g} onJumpToDocument={onJumpToDocument} activeCitationId={activeCitationId} />
          ))}
        </div>
      )}
    </aside>
  );
}
```

(`EmptyState` and `ErrorState` need a `className` prop. Update them to accept `className?: string` and apply `cn('flex h-full items-center justify-center', className)`.)

- [ ] **Step 5: Update `EmptyState` and `ErrorState` to accept `className`**

In `apps/web/src/components/states/empty-state.tsx`, add `className` to props and apply it. In `apps/web/src/components/states/error-state.tsx`, same.

Final shape (modify only the props signature and the wrapper element):

```tsx
// empty-state.tsx
import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  icon?: ReactNode;
  title: string;
  description?: string;
  cta?: ReactNode;
  className?: string;
}

export function EmptyState({ icon = <Inbox className="h-8 w-8" aria-hidden />, title, description, cta, className }: Props) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-12 text-center', className)}>
      {/* unchanged body */}
    </div>
  );
}
```

```tsx
// error-state.tsx
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  code?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ code, message, onRetry, className }: Props) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-12 text-center', className)}>
      {/* unchanged body */}
    </div>
  );
}
```

- [ ] **Step 6: Write `apps/web/src/components/citations/index.ts`**

```ts
export { CitationSidebar } from './citation-sidebar';
export { CitationGroup } from './citation-group';
export { CitationCard } from './citation-card';
export { ConfidencePill } from './confidence-pill';
```

- [ ] **Step 7: Write the test `apps/web/src/test/components/citation-sidebar.test.tsx`**

```tsx
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CitationSidebar } from '@/components/citations/citation-sidebar';
import { ModeProvider } from '@/lib/mode/mode-provider';

const server = setupServer(
  http.get('*/matters/:id/citations', () =>
    HttpResponse.json([
      {
        sourceId: 'src_1',
        sourceTitle: 'Test Kanunu',
        citations: [
          { id: 'c1', sourceId: 'src_1', sourceTitle: 'Test Kanunu', reference: 'm.1', excerpt: 'Bir madde.', confidence: 'high' },
          { id: 'c2', sourceId: 'src_1', sourceTitle: 'Test Kanunu', reference: 'm.2', excerpt: 'İki madde.', confidence: 'medium' },
        ],
      },
    ]),
  ),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const wrap = (ui: React.ReactNode) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <ModeProvider>{ui}</ModeProvider>
    </QueryClientProvider>
  );
};

describe('CitationSidebar', () => {
  it('renders groups and citation cards', async () => {
    render(wrap(<CitationSidebar matterId="m1" />));
    await waitFor(() => expect(screen.getByTestId('citation-c1')).toBeInTheDocument());
    expect(screen.getByText('Test Kanunu')).toBeInTheDocument();
    expect(screen.getByText('m.1')).toBeInTheDocument();
  });

  it('shows empty state when there are no citations', async () => {
    server.use(http.get('*/matters/:id/citations', () => HttpResponse.json([])));
    render(wrap(<CitationSidebar matterId="m2" />));
    await waitFor(() => expect(screen.getByText('Henüz alıntı yok')).toBeInTheDocument());
  });

  it('invokes onJumpToDocument with the citation anchor', async () => {
    const onJump = vi.fn();
    server.use(
      http.get('*/matters/:id/citations', () =>
        HttpResponse.json([
          { sourceId: 's', sourceTitle: 'S', citations: [{ id: 'c1', sourceId: 's', sourceTitle: 'S', reference: 'm.1', excerpt: 'x', confidence: 'high', documentAnchor: '#cit_1' }] },
        ]),
      ),
    );
    render(wrap(<CitationSidebar matterId="m3" onJumpToDocument={onJump} />));
    await waitFor(() => screen.getByTestId('citation-c1'));
    const btn = screen.getByRole('button', { name: /belgeye git/i });
    btn.click();
    expect(onJump).toHaveBeenCalledWith('#cit_1');
  });
});
```

- [ ] **Step 8: Run tests**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test
```

Expected: 3 new tests passing.

- [ ] **Step 9: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/citations apps/web/src/components/states apps/web/src/test/components/citation-sidebar.test.tsx
git commit -m "feat(web): citation components + sidebar test"
```

### Task 33: Sources full page

**Files:**
- Create: `apps/web/src/app/(app)/isler/[matterId]/kaynaklar/page.tsx`

- [ ] **Step 1: Write the full source panel page**

```tsx
'use client';

import { CitationSidebar } from '@/components/citations';

export default function SourcesPage({ params }: { params: { matterId: string } }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Kaynaklar</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Bu işte kullanılan tüm mevzuat ve içtihat alıntıları.
        </p>
      </div>
      <div className="h-[calc(100vh-16rem)]">
        <CitationSidebar matterId={params.matterId} />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/isler/[matterId]/kaynaklar
git commit -m "feat(web): full source/citation panel page"
```

### Task 34: Document preview + scroll sync

**Files:**
- Create: `apps/web/src/components/document/*.tsx`, `apps/web/src/components/document/index.ts`, `apps/web/src/app/(app)/isler/[matterId]/belge/[docId]/page.tsx`

- [ ] **Step 1: Write `apps/web/src/components/document/citation-chip.tsx`**

```tsx
'use client';

import { useCallback } from 'react';
import { cn } from '@/lib/utils';

export function CitationChip({ id, onActivate }: { id: string; onActivate?: (id: string) => void }) {
  const handleClick = useCallback(() => onActivate?.(id), [id, onActivate]);
  return (
    <button
      type="button"
      data-citation-chip
      onClick={handleClick}
      className={cn(
        'mx-0.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary/10 px-1.5 font-mono text-[10px] font-semibold text-primary transition-colors hover:bg-primary/20',
      )}
    >
      {id.replace('cit_', '')}
    </button>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/components/document/document-marginalia.tsx`**

```tsx
import { AlertTriangle, MessageSquare, PenLine, BookMarked } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MarginaliumT } from '@/lib/api/schemas/document';

const iconFor: Record<MarginaliumT['type'], React.ComponentType<{ className?: string }>> = {
  comment: MessageSquare,
  source: BookMarked,
  warning: AlertTriangle,
  edit: PenLine,
};

export function DocumentMarginalia({ items, onAnchorClick }: { items: MarginaliumT[]; onAnchorClick?: (anchor: string) => void }) {
  if (items.length === 0) return null;
  return (
    <ol className="space-y-2">
      {items.map((m) => {
        const Icon = iconFor[m.type];
        return (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onAnchorClick?.(m.anchor)}
              className={cn(
                'flex w-full items-start gap-2 rounded-md border border-border bg-background p-2 text-left font-sans text-xs hover:bg-muted',
              )}
            >
              <Icon className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" />
              <span className="flex-1">{m.body}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
```

- [ ] **Step 3: Write `apps/web/src/components/document/document-preview.tsx`**

```tsx
'use client';

import { useRef, useState, useCallback } from 'react';
import { Badge } from '@/components/ui/badge';
import { CitationChip } from './citation-chip';
import { DocumentMarginalia } from './document-marginalia';
import type { DocumentT } from '@/lib/api/schemas/document';

interface Props {
  document: DocumentT;
  onCitationActivate?: (citationId: string) => void;
}

export function DocumentPreview({ document, onCitationActivate }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | undefined>();

  const handleAnchorClick = useCallback((anchor: string) => {
    const target = containerRef.current?.querySelector(anchor);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setActive(anchor);
    }
  }, []);

  const handleChip = useCallback((id: string) => {
    onCitationActivate?.(id);
    handleAnchorClick(`#${id}`);
  }, [onCitationActivate, handleAnchorClick]);

  // Replace [1] / [2] / [3] markers with chips that target #cit_1 / #cit_2 / #cit_3
  const enhanced = enhanceBodyWithChips(document.body, handleChip);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_220px]">
      <div ref={containerRef} className="rounded-md border border-border bg-background p-8">
        <div className="mb-4 flex items-center gap-2">
          <Badge variant="outline" className="font-mono">v{document.version}</Badge>
          <Badge>{document.status}</Badge>
          <Badge variant="secondary">Taslak — inceleme gerektirir</Badge>
        </div>
        <div className="prose prose-slate max-w-none font-serif" dangerouslySetInnerHTML={{ __html: enhanced }} />
      </div>
      <DocumentMarginalia items={document.marginalia} onAnchorClick={handleAnchorClick} />
    </div>
  );
}

function enhanceBodyWithChips(html: string, onChip: (id: string) => void): string {
  // Match pattern: <a href="#cit_1">[1]</a>  →  <span data-citation-anchor="cit_1">[1]</span>
  return html.replace(/<a href=\"#(cit_\d+)\">\[(\d+)\]<\/a>/g, (_m, id, n) => {
    return `<span data-citation-anchor="${id}"><button data-citation-chip data-citation-id="${id}" style="display:inline-flex;height:1.25rem;min-width:1.25rem;align-items:center;justify-content:center;border-radius:9999px;background:rgb(0 0 0 / 0.06);padding:0 .375rem;font-family:ui-monospace,monospace;font-size:10px;font-weight:600;color:inherit;border:0;cursor:pointer;margin:0 .125rem">[${n}]</button></span>`;
  });
}
```

- [ ] **Step 4: Write `apps/web/src/components/document/index.ts`**

```ts
export { DocumentPreview } from './document-preview';
export { DocumentMarginalia } from './document-marginalia';
export { CitationChip } from './citation-chip';
```

- [ ] **Step 5: Write the document preview page**

```tsx
'use client';

import { useDocument } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState } from '@/components/states';
import { DocumentPreview } from '@/components/document';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { documents } from '@/lib/api';
import { toast } from 'sonner';

export default function DocumentPage({ params }: { params: { matterId: string; docId: string } }) {
  const doc = useDocument(params.docId);
  const exportMut = useMutation({
    mutationFn: (format: 'docx' | 'pdf' | 'html') => documents.export(params.docId, { format }),
    onSuccess: (res) => toast.success('Dışa aktarım hazır', { description: res.url }),
  });

  if (doc.isLoading) return <LoadingSkeleton shape="detail" />;
  if (doc.isError || !doc.data) return <ErrorState code="NOT_FOUND" message="Belge bulunamadı." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight">{doc.data.title}</h1>
          <p className="font-sans text-xs text-muted-foreground">v{doc.data.version} · {new Date(doc.data.updatedAt).toLocaleString('tr-TR')}</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => exportMut.mutate('docx')} disabled={exportMut.isPending}>
            <Download className="mr-1 h-4 w-4" /> DOCX
          </Button>
          <Button size="sm" onClick={() => exportMut.mutate('pdf')} disabled={exportMut.isPending}>
            <Download className="mr-1 h-4 w-4" /> PDF
          </Button>
        </div>
      </div>
      <DocumentPreview document={doc.data} />
    </div>
  );
}
```

- [ ] **Step 6: Verify**

Open `http://localhost:8131/isler/mat_01HWIS_AKDI/belge/doc_01HWIS_v3`. Expected: title + version + status badges, two-column layout, doc body rendered as HTML, citation chips inline (e.g. `[1]`, `[2]`), marginalia rail on the right with source links. Clicking a chip in the body should scroll to the corresponding anchor.

- [ ] **Step 7: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/components/document apps/web/src/app/(app)/isler/[matterId]/belge
git commit -m "feat(web): document preview with inline citation chips + marginalia"
```

### Task 35: Export screen

**Files:**
- Create: `apps/web/src/app/(app)/isler/[matterId]/disari-aktar/page.tsx`

- [ ] **Step 1: Write the export page**

```tsx
'use client';

import { useState } from 'react';
import { useDocumentsForMatter } from '@/lib/hooks';
import { LoadingSkeleton, ErrorState, EmptyState, SuccessState } from '@/components/states';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, FileText } from 'lucide-react';
import { documents } from '@/lib/api';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

export default function ExportPage({ params }: { params: { matterId: string } }) {
  const docs = useDocumentsForMatter(params.matterId);
  const [exported, setExported] = useState<{ url: string; format: string } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [format, setFormat] = useState<'docx' | 'pdf' | 'html'>('docx');

  const exportMut = useMutation({
    mutationFn: () => documents.export(selected!, { format }),
    onSuccess: (res) => {
      setExported({ url: res.url, format: res.format });
      toast.success('Dışa aktarım hazır');
    },
  });

  if (docs.isLoading) return <LoadingSkeleton shape="detail" />;
  if (docs.isError) return <ErrorState code="FETCH_FAILED" message="Belgeler yüklenemedi." />;
  if (!docs.data || docs.data.length === 0) return <EmptyState title="Dışa aktarılacak belge yok" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Dışa aktar</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">Bir belge ve format seçin, dışa aktarın.</p>
      </div>

      {exported ? (
        <SuccessState
          title={`${exported.format.toUpperCase()} hazır`}
          description="İndirme bağlantısı 5 dakika geçerlidir."
          cta={
            <div className="flex gap-2">
              <Button asChild><a href={exported.url} download>İndir</a></Button>
              <Button variant="secondary" onClick={() => setExported(null)}>Yeni dışa aktarım</Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Belge seç</CardTitle>
              <CardDescription>Dışa aktarmak istediğiniz belge.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {docs.data.map((d) => (
                <button
                  type="button"
                  key={d.id}
                  onClick={() => setSelected(d.id)}
                  data-active={selected === d.id}
                  className="flex w-full items-center gap-2 rounded-md border border-border bg-background p-2 font-sans text-sm hover:bg-muted data-[active=true]:border-primary data-[active=true]:bg-primary/5"
                >
                  <FileText className="h-4 w-4" />
                  <span className="flex-1 truncate text-left">{d.title}</span>
                </button>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Format</CardTitle>
              <CardDescription>Sunum için format.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2">
                {(['docx', 'pdf', 'html'] as const).map((f) => (
                  <button
                    type="button"
                    key={f}
                    onClick={() => setFormat(f)}
                    data-active={format === f}
                    className="rounded-md border border-border bg-background p-3 font-sans text-sm uppercase data-[active=true]:border-primary data-[active=true]:bg-primary/5"
                  >
                    {f}
                  </button>
                ))}
              </div>
              <Button className="mt-4 w-full" onClick={() => exportMut.mutate()} disabled={!selected || exportMut.isPending}>
                <Download className="mr-1 h-4 w-4" /> Dışa aktar
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/isler/[matterId]/disari-aktar
git commit -m "feat(web): export screen with format picker"
```

### Task 36: Placeholder pages (Kaynak Yönetimi, Ayarlar, API Anahtarları)

**Files:**
- Create: `apps/web/src/app/(app)/kaynak-yonetimi/page.tsx`, `apps/web/src/app/(app)/ayarlar/page.tsx`, `apps/web/src/app/(app)/api-anahtarlari/page.tsx`, plus their client components.

These three pages are first-class placeholders: real components, real data from the mock API, but the flows behind them are not production-polished. Use the same component primitives as the rest of the app.

- [ ] **Step 1: Write `apps/web/src/app/(app)/kaynak-yonetimi/page.tsx` (server) + `legal-sources-table.tsx` (client)**

```tsx
// page.tsx
import { LegalSourcesTable } from './legal-sources-table';
export const metadata = { title: 'Kaynak Yönetimi' };
export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Kaynak Yönetimi</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">
          Hukuki kaynaklar — mevzuat, içtihat, içtihat birleştirme kararları.
        </p>
      </div>
      <LegalSourcesTable />
    </div>
  );
}
```

```tsx
// legal-sources-table.tsx
'use client';
import { useQuery } from '@tanstack/react-query';
import { sources } from '@/lib/api';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Library } from 'lucide-react';

export function LegalSourcesTable() {
  const q = useQuery({ queryKey: ['sources'], queryFn: ({ signal }) => sources.list(signal) });
  if (q.isLoading) return <LoadingSkeleton shape="list" />;
  if (q.isError) return <ErrorState code="FETCH_FAILED" message="Kaynaklar yüklenemedi." />;
  if (!q.data || q.data.length === 0) return <EmptyState icon={<Library className="h-8 w-8" />} title="Kaynak yok" />;
  return (
    <div className="rounded-md border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Başlık</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Tür</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Kayıt</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Son senkron</TableHead>
            <TableHead className="font-sans text-xs uppercase tracking-wider">Durum</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {q.data.map((s) => (
            <TableRow key={s.id}>
              <TableCell>
                <p className="font-serif text-sm font-medium">{s.title}</p>
                {s.reference && <p className="font-mono text-[11px] text-muted-foreground">{s.reference}</p>}
              </TableCell>
              <TableCell className="font-sans text-sm">{s.type}</TableCell>
              <TableCell className="font-sans text-sm">{s.entryCount.toLocaleString('tr-TR')}</TableCell>
              <TableCell className="font-sans text-xs text-muted-foreground">{new Date(s.lastSyncAt).toLocaleDateString('tr-TR')}</TableCell>
              <TableCell><Badge variant={s.status === 'active' ? 'default' : 'outline'}>{s.status}</Badge></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
```

- [ ] **Step 2: Write `apps/web/src/app/(app)/ayarlar/page.tsx` (server) + `settings-form.tsx` (client)**

```tsx
// page.tsx
import { SettingsForm } from './settings-form';
export const metadata = { title: 'Ayarlar' };
export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">Ayarlar</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">Profil, mod ve bildirim tercihleri.</p>
      </div>
      <SettingsForm />
    </div>
  );
}
```

```tsx
// settings-form.tsx
'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settings as api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { LoadingSkeleton, ErrorState } from '@/components/states';
import { toast } from 'sonner';

export function SettingsForm() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['settings'], queryFn: ({ signal }) => api.get(signal) });
  const m = useMutation({
    mutationFn: api.patch,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['settings'] }); toast.success('Ayarlar kaydedildi'); },
  });

  if (q.isLoading) return <LoadingSkeleton shape="detail" />;
  if (q.isError || !q.data) return <ErrorState code="FETCH_FAILED" message="Ayarlar yüklenemedi." />;

  const s = q.data;
  return (
    <div className="space-y-4 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profil</CardTitle>
          <CardDescription>Görünür adınız ve e-posta adresiniz.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="displayName">Görünür ad</Label>
            <Input id="displayName" defaultValue={s.displayName} onBlur={(e) => m.mutate({ displayName: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">E-posta</Label>
            <Input id="email" type="email" defaultValue={s.email} onBlur={(e) => m.mutate({ email: e.target.value })} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Bildirimler</CardTitle>
          <CardDescription>Belirli olaylarda bildirim al.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(['agentStepComplete', 'citationAdded', 'exportReady'] as const).map((k) => (
            <div key={k} className="flex items-center justify-between">
              <Label className="font-sans">{labelFor(k)}</Label>
              <Switch checked={s.notifications[k]} onCheckedChange={(v) => m.mutate({ notifications: { ...s.notifications, [k]: v } })} />
            </div>
          ))}
        </CardContent>
      </Card>
      <Button onClick={() => qc.invalidateQueries({ queryKey: ['settings'] })} variant="secondary">Yenile</Button>
    </div>
  );
}

function labelFor(k: 'agentStepComplete' | 'citationAdded' | 'exportReady') {
  return k === 'agentStepComplete' ? 'Ajan adımı tamamlandığında' : k === 'citationAdded' ? 'Yeni alıntı eklendiğinde' : 'Dışa aktarım hazır olduğunda';
}
```

- [ ] **Step 3: Write `apps/web/src/app/(app)/api-anahtarlari/page.tsx` (server) + `mcp-tokens-list.tsx` (client)**

```tsx
// page.tsx
import { McpTokensList } from './mcp-tokens-list';
export const metadata = { title: 'API Anahtarları' };
export default function Page() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight">MCP / API Anahtarları</h1>
        <p className="mt-1 font-sans text-sm text-muted-foreground">Harici ajanların HukukOS'a erişimi için.</p>
      </div>
      <McpTokensList />
    </div>
  );
}
```

```tsx
// mcp-tokens-list.tsx
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mcpTokens } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { LoadingSkeleton, ErrorState, EmptyState } from '@/components/states';
import type { McpTokenCreateT } from '@/lib/api/schemas/mcp-token';

const SCOPES = [
  { value: 'matters:read', label: 'İşler (okuma)' },
  { value: 'documents:read', label: 'Belgeler (okuma)' },
  { value: 'agent-runs:read', label: 'Ajan çalışmaları (okuma)' },
  { value: 'matters:write', label: 'İşler (yazma)' },
];

export function McpTokensList() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['mcp-tokens'], queryFn: ({ signal }) => mcpTokens.list(signal) });
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [scopes, setScopes] = useState<string[]>(['matters:read']);
  const [created, setCreated] = useState<{ secret: string; label: string } | null>(null);

  const create = useMutation({
    mutationFn: (body: McpTokenCreateT) => mcpTokens.create(body),
    onSuccess: (t) => { qc.invalidateQueries({ queryKey: ['mcp-tokens'] }); setCreated({ secret: t.secret, label: t.label }); setOpen(false); setLabel(''); },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => mcpTokens.revoke(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['mcp-tokens'] }); toast.success('Token iptal edildi'); },
  });

  if (q.isLoading) return <LoadingSkeleton shape="list" />;
  if (q.isError) return <ErrorState code="FETCH_FAILED" message="Token'lar yüklenemedi." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="font-sans text-sm text-muted-foreground">{q.data?.length ?? 0} aktif token</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Yeni token</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Yeni MCP token</DialogTitle>
              <DialogDescription>Bir etiket ve kapsam seçin. Token bir kez gösterilecek.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 font-sans">
              <div className="space-y-1.5">
                <Label htmlFor="lbl">Etiket</Label>
                <Input id="lbl" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="örn. Claude Code" />
              </div>
              <div className="space-y-1.5">
                <Label>Kapsamlar</Label>
                <div className="space-y-1">
                  {SCOPES.map((s) => (
                    <label key={s.value} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={scopes.includes(s.value)} onChange={(e) => setScopes(e.target.checked ? [...scopes, s.value] : scopes.filter((x) => x !== s.value))} />
                      {s.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setOpen(false)}>İptal</Button>
              <Button onClick={() => create.mutate({ label, scopes })} disabled={!label || scopes.length === 0 || create.isPending}>Oluştur</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {created && (
        <Card className="border-success/40 bg-success/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-success"><KeyRound className="h-4 w-4" /> Token oluşturuldu</CardTitle>
            <CardDescription>Bu değeri güvenli bir yere kaydedin — bir daha gösterilmeyecek.</CardDescription>
          </CardHeader>
          <CardContent>
            <code className="block break-all rounded bg-background p-2 font-mono text-xs">{created.secret}</code>
            <Button size="sm" variant="ghost" className="mt-2" onClick={() => setCreated(null)}>Kapattım, kapat</Button>
          </CardContent>
        </Card>
      )}

      {!q.data || q.data.length === 0 ? (
        <EmptyState icon={<KeyRound className="h-8 w-8" />} title="Token yok" description="Yeni bir token oluşturarak başlayın." />
      ) : (
        <div className="space-y-2">
          {q.data.map((t) => (
            <Card key={t.id}>
              <CardContent className="flex items-center gap-3 p-4">
                <KeyRound className="h-4 w-4 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="font-serif text-sm font-medium">{t.label}</p>
                  <p className="font-mono text-xs text-muted-foreground">{t.prefix}…</p>
                </div>
                <div className="hidden gap-1 md:flex">
                  {t.scopes.map((s) => <Badge key={s} variant="outline" className="font-mono text-[10px]">{s}</Badge>)}
                </div>
                <Button variant="ghost" size="icon" aria-label="İptal" onClick={() => revoke.mutate(t.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Verify all 13 routes**

- `/` — Landing
- `/giris` — Login
- `/pano` — Dashboard
- `/isler` — Matters list
- `/isler/yeni` — New wizard
- `/isler/mat_01HWIS_AKDI` — Workspace
- `/isler/mat_01HWIS_AKDI/akis` — Agent run
- `/isler/mat_01HWIS_AKDI/kaynaklar` — Citations
- `/isler/mat_01HWIS_AKDI/belge/doc_01HWIS_v3` — Doc preview
- `/isler/mat_01HWIS_AKDI/disari-aktar` — Export
- `/kaynak-yonetimi` — Legal sources admin
- `/ayarlar` — Settings
- `/api-anahtarlari` — MCP tokens

All should load without runtime errors.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/kaynak-yonetimi apps/web/src/app/(app)/ayarlar apps/web/src/app/(app)/api-anahtarlari
git commit -m "feat(web): placeholder pages (legal sources, settings, MCP tokens)"
```

**End of Phase 8.** All 13 pages are reachable with real components, real data, and a coherent design language.

---

## Phase 9 — Tests + product docs + final integration

### Task 37: Final unit test for ModeToggle (covered) + ensure all tests pass

- [ ] **Step 1: Run the full test suite and ensure green**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web test
```

Expected: 3 (mode-toggle) + 1 (wizard-step) + 3 (timeline-step) + 3 (citation-sidebar) + 2 (schemas) + 3 (client) = **15 tests passing**.

If any fail, fix the source or test inline; do not skip.

- [ ] **Step 2: Commit any fixes**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web
git commit -m "test(web): ensure all foundation unit tests pass"
```

### Task 38: Wire workspace topbar breadcrumbs via the layout

The matter workspace currently has its own `WorkspaceHeader` (matter-scoped). The topbar still shows the global breadcrumb. The matter-scoped header should be the only "header" inside the workspace. Confirm the layout uses `<WorkspaceHeader>` and the global `<Topbar>` is still rendered above it. If both render, the topbar becomes redundant inside a matter. Resolve by either:
- Hiding the topbar inside the matter layout (preferred for focus), or
- Keeping both with `WorkspaceHeader` acting as a sub-header.

For the foundation: **keep both**. The topbar carries the user menu, theme toggle, and global search; the `WorkspaceHeader` is the matter-specific sub-header. This matches the spec's ASCII layout.

- [ ] **Step 1: Verify by visual check**

Open `http://localhost:8131/isler/mat_01HWIS_AKDI`. Expected:
1. Top global topbar (sidebar's full width, with breadcrumb `Pano / İşler / mat_01HW…` and the right-side controls).
2. `WorkspaceHeader` (matter title + status + mode toggle) below it.
3. 3-column workspace.

If this order is wrong, swap the order in `apps/web/src/app/(app)/isler/[matterId]/layout.tsx`.

- [ ] **Step 2: Commit if a change was made**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web/src/app/(app)/isler/\[matterId\]/layout.tsx
git commit -m "fix(web): resolve topbar order inside matter workspace"
```

### Task 39: Product documentation `docs/product/web-ux.md`

**Files:**
- Create: `docs/product/web-ux.md`

- [ ] **Step 1: Write `docs/product/web-ux.md`**

```markdown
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
  `CitationSidebar`, schemas, typed client.
- Add tests for new primitives and Zod schemas in the same PR.

## 10. Disclaimer (UI text)

The current disclaimer strings are in `lib/i18n/strings.ts`. Update
both `citizen` and `lawyer` values when adjusting wording. Do not
hardcode legal language in components.
```

- [ ] **Step 2: Commit the doc**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add docs/product/web-ux.md
git commit -m "docs(web): product UX & design spec"
```

### Task 40: Final integration check

- [ ] **Step 1: Run all monorepo validations**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Expected: all green. Fix any issues inline.

- [ ] **Step 2: Run the dev server and walk the vertical slice**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm --filter @hukukos/web dev
```

Walk: Landing → Giriş (any creds) → Pano → İşler → Yeni iş (complete the wizard) → Workspace → Akış (watch the timeline animate) → Kaynaklar → Belge → Dışa aktar → Kaynak Yönetimi → Ayarlar → API Anahtarları.

Toggle mode (citizen / lawyer) on a few pages. Toggle theme (light / dark / system).

- [ ] **Step 3: Visual check at three breakpoints**

In Chrome devtools, set viewport to 360, 768, 1280, 1920 px and check each page renders without overflow or clipping. The workspace below 1024px is allowed to look like a draft — single-column is in scope, sheet pattern is v0.3.

- [ ] **Step 4: Final commit (if anything was fixed)**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add apps/web docs
git commit -m "chore(web): final integration polish"
```

**End of Phase 9. Foundation shippable.**

---

## Final summary

- 13 pages reachable, vertical slice in production polish.
- 16 typed API endpoints, Zod-validated end to end.
- Citizen / lawyer mode is a real provider; 5 things change.
- Mock API via MSW; swap with `NEXT_PUBLIC_USE_MOCKS=false`.
- 15 unit tests covering schemas, typed client, and 4 critical components.
- Design tokens, typography, and motion codified in CSS variables + Tailwind config.
- `docs/product/web-ux.md` captures the system.

**Next recommended steps (not in this plan):**
1. Server-side persistence + real auth.
2. Real LLM-backed agent calls (replaces MSW scripted run).
3. Workspace sheet pattern for `< 1024px` viewports.
4. Generated types from `apps/api` OpenAPI.
5. i18n setup (next-intl) so EN is a real option.









