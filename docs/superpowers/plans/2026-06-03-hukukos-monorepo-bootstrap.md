# HukukOS Monorepo Bootstrap Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Bootstrap a production-grade pnpm + Turborepo monorepo for HukukOS, a modular Turkish legal assistant platform with web, API, worker, MCP server, and agent-ready packages.

**Architecture:** Modular monorepo with three deployable apps (`web`, `api`, `worker`) and 14 packages split into three layers: (1) infrastructure (`config`, `database`, `auth`, `observability`, `test-utils`, `ui`), (2) domain (`core`, `legal-dsl`, `legal-sources`, `rag`, `agent-engine`, `document-generator`, `templates`, `mcp-server`). All legal logic lives in domain packages; web app is a thin client. All external systems (LLM, vector store, legal sources) are accessed via adapters.

**Tech Stack:** pnpm 11 + Turborepo, Node 24, TypeScript 5.6 strict, Fastify (API), Vite + React 18 (web), BullMQ (worker), Drizzle ORM + PostgreSQL, @modelcontextprotocol/sdk, Zod, Pino, Tailwind CSS, Vitest, ESLint 9, Prettier, Docker Compose.

---

## Tech Decisions (locked)

| Layer | Choice | Why |
|---|---|---|
| Package manager | pnpm 11 | User-specified |
| Monorepo | Turborepo | User-specified |
| API framework | Fastify 5 | TS-first, fast, plugin ecosystem |
| Web framework | Vite + React 18 | Lightweight, fast HMR, easy to extend to Next.js later |
| Worker | BullMQ + ioredis | Battle-tested Redis queue |
| ORM | Drizzle | TS-first, SQL-like, light |
| LLM SDK | @anthropic-ai/sdk (provider abstraction) | Best-in-class, but pluggable |
| MCP SDK | @modelcontextprotocol/sdk | Official |
| Validation | Zod | De-facto standard |
| Logging | Pino | Fastest, structured |
| Styling | Tailwind CSS 3 | Standard, well-supported |
| UI components | Custom (Tailwind + Radix primitives) | No lock-in, no Inter font default |
| Auth | JWT (HS256) with refresh token | Simple, well-understood |
| Vector store | Adapter pattern (pgvector/Meilisearch/InMemory) | Pluggable |
| Document gen | `docx` package | Pure-TS, no native deps |
| Testing | Vitest | Vite-native, fast |
| Lint | ESLint 9 flat config | Current standard |

---

## Port Strategy (per global CLAUDE.md)

| Service | Host Port | Notes |
|---|---|---|
| API | 8132 | Backend range |
| Web | 3145 | Frontend range |
| Admin (future) | 4100–4199 | Reserved |
| PostgreSQL | 5441 | DB range |
| Redis | 6391 | Avoid host 6379 (in use) |
| Meilisearch | 7701 | Optional |
| MailHog (future) | 8043 | Reserved |

---

## File Structure

```
hukukos/
├── .github/workflows/ci.yml
├── .gitignore
├── .editorconfig
├── .nvmrc
├── .prettierrc.json
├── .prettierignore
├── eslint.config.mjs
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
├── tsconfig.json
├── README.md
├── .env.example
├── docker-compose.yml
├── docs/
│   ├── architecture/overview.md
│   └── decisions/0001-monorepo-architecture.md
├── apps/
│   ├── api/         (Fastify backend, port 8132)
│   ├── web/         (Vite + React, port 3145)
│   └── worker/      (BullMQ background jobs)
└── packages/
    ├── config/          (shared tsconfig/eslint)
    ├── core/            (domain types, Result, errors)
    ├── legal-dsl/       (legal DSL types)
    ├── legal-sources/   (mevzuat.gov.tr, Yargıtay, etc. adapters)
    ├── rag/             (RAG pipeline + vector store adapters)
    ├── mcp-server/      (MCP server)
    ├── agent-engine/    (LLM-powered agent workflows)
    ├── document-generator/  (DOCX/PDF generation)
    ├── templates/       (legal document templates)
    ├── ui/              (React component library)
    ├── database/        (Drizzle schema + client)
    ├── auth/            (JWT issue/verify, RBAC)
    ├── observability/   (Pino logger, metrics)
    └── test-utils/      (Vitest helpers)
```

---

## Implementation Phases

### Phase 1: Root foundation
- Root `package.json`, `pnpm-workspace.yaml`, `turbo.json`
- `tsconfig.base.json` with strict mode
- `eslint.config.mjs` flat config
- `.prettierrc.json`, `.prettierignore`
- `.gitignore`, `.editorconfig`, `.nvmrc`
- Root `README.md`, root `.env.example`
- Install root dev dependencies

### Phase 2: Shared infra packages
- `packages/config` — shared tsconfig + eslint config
- `packages/observability` — Pino logger
- `packages/test-utils` — Vitest setup helpers
- `packages/core` — domain types, `Result<T,E>`, base error class
- `packages/database` — Drizzle schema (users, sessions, etc.) + client
- `packages/auth` — JWT issue/verify, password hashing
- `packages/ui` — React component library (Tailwind, no Inter)

### Phase 3: Domain packages
- `packages/legal-dsl` — legal domain types (Statute, Article, Case)
- `packages/legal-sources` — adapter interface + 4 stub adapters
- `packages/rag` — embedding + vector store adapters + retrieval pipeline
- `packages/templates` — JSON-based legal templates with placeholders
- `packages/document-generator` — DOCX generation from templates
- `packages/agent-engine` — agent loop with provider abstraction
- `packages/mcp-server` — MCP server with legal tools

### Phase 4: Apps
- `apps/api` — Fastify server with health, auth, legal sources endpoints
- `apps/web` — Vite + React landing + dashboard shell
- `apps/worker` — BullMQ worker for document generation

### Phase 5: Docker & CI
- `docker-compose.yml` — PostgreSQL, Redis, Meilisearch
- `.github/workflows/ci.yml` — install, lint, typecheck, test, build

### Phase 6: Documentation
- `docs/architecture/overview.md`
- `docs/decisions/0001-monorepo-architecture.md`

### Phase 7: Validation
- `pnpm install`
- `pnpm typecheck` (must pass)
- `pnpm build` (must pass)
- Boot web, api, worker smoke tests

---

## Validation Plan

After every phase:
1. `pnpm install` — must succeed
2. `pnpm -r typecheck` — must pass with 0 errors
3. `pnpm -r build` — must succeed (after Phase 4)
4. Smoke test each app shell (after Phase 4)
5. `docker compose config` — must validate

---

## Done Criteria

- [ ] `pnpm install` succeeds
- [ ] `pnpm typecheck` passes with 0 errors
- [ ] `pnpm build` succeeds for all packages and apps
- [ ] All three apps boot with `pnpm dev`
- [ ] `docker compose up -d` starts postgres + redis
- [ ] CI workflow validates on push
- [ ] Architecture docs and ADR exist
- [ ] Root README explains HukukOS purpose
