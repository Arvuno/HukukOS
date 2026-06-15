# HukukOS

> Turkish legal operations platform for source-grounded drafting, retrieval, workflow execution, and MCP-native agent access.

HukukOS is a monorepo for structured legal work in Turkish. It combines a web workspace, Fastify API, background worker, MCP server, legal-domain packages, and deployment runbooks in one repository. The design goal is simple: legal workflows should be inspectable, composable, and operationally deployable.

> Disclaimer: HukukOS produces drafts and workflow outputs, not legal advice or legal representation. Every generated artifact must be reviewed by a qualified lawyer before use.

## What HukukOS includes

- A Next.js web app for case work, source exploration, dashboard flows, and MCP token management
- A Fastify API for matters, retrieval, documents, agent runs, sources, and MCP token issuance
- A BullMQ worker for background processing
- An MCP server that exposes HukukOS capabilities to MCP-compatible clients
- Shared packages for legal DSL, RAG, templates, document generation, auth, database, storage, and observability
- Runbooks for deployment, env vars, observability, backups, incident response, and MCP setup

## Product principles

- Source-grounded outputs: legal claims are expected to tie back to retrieved sources
- Modular architecture: apps are thin boundaries; domain logic lives in packages
- Adapter-first integrations: legal sources, storage, vector search, and LLM providers are swappable
- Workflow visibility: agent and retrieval behavior is intended to be observable and auditable
- MCP-native extensibility: the product is designed to be usable by external agent runtimes

## Monorepo layout

```text
hukukos/
├── apps/
│   ├── api/                  Fastify HTTP API
│   ├── web/                  Next.js 15 web app
│   └── worker/               BullMQ worker
├── packages/
│   ├── agent-engine/         Agent workflows and runtime
│   ├── auth/                 JWT helpers and RBAC
│   ├── config/               Shared TypeScript and ESLint config
│   ├── core/                 Shared result/error primitives
│   ├── database/             Drizzle schema, migrations, repositories
│   ├── document-generator/   DOCX/PDF/HTML/Text generation
│   ├── legal-dsl/            Legal domain models and examples
│   ├── legal-sources/        Source adapters and sync model
│   ├── mcp-server/           Model Context Protocol server
│   ├── observability/        Logging, metrics, error tracking hooks
│   ├── rag/                  Retrieval and ranking pipeline
│   ├── storage/              Evidence/document storage abstractions
│   ├── templates/            Legal document templates
│   ├── test-utils/           Shared test helpers
│   └── ui/                   Shared React UI components
├── docs/
│   ├── architecture/         Architecture notes
│   ├── runbooks/             Ops and deployment docs
│   └── final-audit/          Final readiness audit reports
├── docker-compose.prod.example.yml
├── pnpm-workspace.yaml
└── turbo.json
```

## Local development

### Prerequisites

- Node.js 20+
- pnpm 11+
- Docker Engine with Compose

### Bootstrap

```bash
pnpm install

cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
cp apps/worker/.env.example apps/worker/.env
cp packages/mcp-server/.env.example packages/mcp-server/.env

pnpm docker:up
pnpm dev
```

### Default local ports

- Web: `http://localhost:8131`
- API: `http://localhost:8132`
- MCP dev HTTP: `http://localhost:8133`
- Worker health: `http://localhost:8134/health`
- MCP health: `http://localhost:8135/health`

### Useful commands

```bash
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm format
pnpm docker:up
pnpm docker:down
pnpm docker:logs
```

## Deployment and operations

Production deployment assets are already in the repo:

- `apps/api/Dockerfile`
- `apps/web/Dockerfile`
- `apps/worker/Dockerfile`
- `packages/mcp-server/Dockerfile`
- `docker-compose.prod.example.yml`

Start with these runbooks:

- [`docs/runbooks/deployment.md`](./docs/runbooks/deployment.md)
- [`docs/runbooks/env-vars.md`](./docs/runbooks/env-vars.md)
- [`docs/runbooks/observability.md`](./docs/runbooks/observability.md)
- [`docs/runbooks/backup-restore.md`](./docs/runbooks/backup-restore.md)
- [`docs/runbooks/incident-response.md`](./docs/runbooks/incident-response.md)
- [`docs/runbooks/mcp-setup.md`](./docs/runbooks/mcp-setup.md)

## Architecture references

- [`docs/architecture/overview.md`](./docs/architecture/overview.md)
- [`docs/architecture/agent-engine.md`](./docs/architecture/agent-engine.md)
- [`docs/architecture/legal-dsl.md`](./docs/architecture/legal-dsl.md)
- [`docs/architecture/rag.md`](./docs/architecture/rag.md)
- [`docs/architecture/database.md`](./docs/architecture/database.md)
- [`docs/architecture/mcp.md`](./docs/architecture/mcp.md)
- [`docs/decisions/0001-monorepo-architecture.md`](./docs/decisions/0001-monorepo-architecture.md)

## Readiness snapshot

The repository now includes:

- health checks for `web`, `api`, `worker`, and `mcp-server`
- metrics and structured logging foundations
- request IDs
- deployment and incident runbooks
- a final audit under [`docs/final-audit`](./docs/final-audit)

If you need the current readiness position before deployment, read:

- [`docs/final-audit/00_EXECUTIVE_SUMMARY.md`](./docs/final-audit/00_EXECUTIVE_SUMMARY.md)
- [`docs/final-audit/13_GO_NO_GO_DECISION.md`](./docs/final-audit/13_GO_NO_GO_DECISION.md)

## Safety boundary

- HukukOS should be treated as a drafting and workflow system, not a legal decision-maker.
- Generated content must be lawyer-reviewed before filing, dispatch, or client use.
- Unsupported or weakly grounded outputs should not be presented as verified legal conclusions.

## License

`UNLICENSED`. Proprietary repository unless the project owner states otherwise.
