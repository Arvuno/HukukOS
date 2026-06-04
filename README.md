# HukukOS

**A modular operating system for Turkish legal work.**

HukukOS is a production-grade platform for citizens, lawyers, and external agents to run structured legal workflows. It is not a chatbot. It is a legal operating system: every output is traceable to facts, sources, templates, and reasoning steps; legal logic lives in dedicated packages, not in UI code; and external systems (LLM providers, vector stores, legal sources) are accessed through swappable adapters.

> ⚠️ **Disclaimer.** HukukOS produces **drafts**, not legal advice. Every generated document must be reviewed by a qualified lawyer before use. HukukOS does not provide legal representation.

---

## Why HukukOS

1. **Modular by design.** Web, API, and worker are deployable in isolation. Legal logic is split into 14 packages with clear contracts.
2. **Sources are updatable.** Turkish legal sources (mevzuat.gov.tr, Yargıtay, Danıştay, Anayasa Mahkemesi, etc.) are accessed through adapters that can be replaced or extended.
3. **MCP-first.** A first-class Model Context Protocol server exposes HukukOS tools to Claude Desktop, Claude Code, and any MCP-compatible agent.
4. **Agent-ready.** Workflows are first-class citizens: a `user_intent` is decomposed into steps, each grounded in legal sources, and each traceable.
5. **No unsupported claims.** Every legal citation in generated output is linked to a source. The system refuses to answer when sources are insufficient.

---

## Repository Layout

```
hukukos/
├── apps/
│   ├── api/              Fastify HTTP API (port 8132)
│   ├── web/              Vite + React web app (port 3145)
│   └── worker/           BullMQ background jobs
├── packages/
│   ├── core/             Domain types, Result, errors
│   ├── legal-dsl/        Legal DSL types (Statute, Article, Case)
│   ├── legal-sources/    Adapters for Turkish legal sources
│   ├── rag/              Retrieval-Augmented Generation pipeline
│   ├── mcp-server/       Model Context Protocol server
│   ├── agent-engine/     LLM-powered agent workflows
│   ├── document-generator/  DOCX/PDF document generation
│   ├── templates/        Legal document templates
│   ├── ui/               React component library
│   ├── config/           Shared TS / ESLint configs
│   ├── database/         Drizzle ORM + PostgreSQL
│   ├── auth/             JWT issue/verify, RBAC
│   ├── observability/    Pino logger, metrics
│   └── test-utils/       Vitest helpers
├── docs/                 Architecture and decision records
├── docker-compose.yml    Local PostgreSQL / Redis / Meilisearch
└── turbo.json            Turborepo task pipeline
```

---

## Quick Start

### Prerequisites

- Node.js >= 20
- pnpm 11+
- Docker (for local PostgreSQL, Redis, Meilisearch)

### Bootstrap

```bash
# 1. Install dependencies
pnpm install

# 2. Copy env templates
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/web/.env.example apps/web/.env

# 3. Start local infrastructure
pnpm docker:up

# 4. Run database migrations
pnpm --filter @hukukos/database migrate

# 5. Start all apps
pnpm dev
```

Open:
- Web: http://localhost:3145
- API: http://localhost:8132
- API health: http://localhost:8132/health

### Common commands

```bash
pnpm dev          # Run all apps in dev mode
pnpm build        # Build all packages and apps
pnpm typecheck    # Run TypeScript checks across the monorepo
pnpm lint         # Lint all packages
pnpm test         # Run unit tests
pnpm format       # Format with Prettier
pnpm docker:up    # Start local infrastructure
pnpm docker:down  # Stop local infrastructure
```

---

## Architecture

See [`docs/architecture/overview.md`](./docs/architecture/overview.md) for the full architecture overview.

See [`docs/decisions/0001-monorepo-architecture.md`](./docs/decisions/0001-monorepo-architecture.md) for the monorepo decision record.

### Layering

```
┌────────────────────────────────────────────────────┐
│  apps/web          Thin React client                │
│  apps/api          HTTP boundary (Fastify)          │
│  apps/worker       Background jobs (BullMQ)         │
├────────────────────────────────────────────────────┤
│  packages/mcp-server   MCP tool surface             │
│  packages/agent-engine Agent workflow loop          │
├────────────────────────────────────────────────────┤
│  packages/rag              RAG pipeline             │
│  packages/document-generator  DOCX/PDF              │
│  packages/legal-sources    Source adapters          │
│  packages/templates        Legal templates          │
│  packages/legal-dsl        Domain types             │
├────────────────────────────────────────────────────┤
│  packages/auth            JWT + RBAC                │
│  packages/database        Drizzle + PostgreSQL      │
│  packages/observability   Logger, metrics          │
│  packages/core            Shared domain primitives │
├────────────────────────────────────────────────────┤
│  packages/ui              React components          │
│  packages/config          Shared TS/ESLint configs  │
│  packages/test-utils      Test helpers              │
└────────────────────────────────────────────────────┘
```

**Rules:**

- Apps depend on packages. Packages never depend on apps.
- Domain packages (`core`, `legal-dsl`, `legal-sources`, `rag`, `agent-engine`, `document-generator`, `templates`, `mcp-server`) do not depend on infrastructure packages unless explicitly needed.
- All external systems (LLM, vector store, legal sources) are accessed through adapters in `packages/*/src/adapters/`.
- Legal logic never lives in `apps/web`. The web app is a presentation layer.

---

## Safety Boundaries

- **Drafts, not advice.** Every generated document is marked as a draft.
- **Source-grounded.** Legal claims in outputs are linked to retrieved sources. The agent engine refuses to answer when retrieval returns nothing.
- **No unverified citations.** A citation that cannot be linked to a retrieved source is dropped.
- **No legal representation.** HukukOS does not replace a lawyer; it augments one.

---

## License

UNLICENSED — proprietary. See license terms with the project owner.
