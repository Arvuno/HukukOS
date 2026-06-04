# HukukOS — Architecture Overview

> Status: **v0.1.0 — initial bootstrap.** The architecture described here is the
> target shape; the implementation in this milestone ships the working
> skeletons and contracts, with selected adapters (legal sources, vector store,
> LLM provider) intentionally stubbed.

## 1. Goals

1. **Modular by default.** A team can swap any package without rewriting
   adjacent layers.
2. **Source-grounded output.** No legal claim in a generated artifact is
   allowed to be unsupported. Every claim is linked to a retrieved source.
3. **MCP-first.** External agents (Claude Desktop, Claude Code, custom) drive
   HukukOS through a first-class Model Context Protocol server.
4. **Traceable workflows.** Each agent run produces a step-by-step trace:
   retrieve → reason → answer (or refuse). Every step is timestamped and
   citation-aware.
5. **Safe by construction.** Generated content is marked **TASLAK** (draft)
   at every layer — UI banner, API response, document output, MCP result.

## 2. Layering

```
┌────────────────────────────────────────────────────────────────┐
│ Presentation                                                     │
│  apps/web          Vite + React 18                              │
│  apps/api          Fastify HTTP boundary                         │
│  apps/worker       BullMQ background processor                  │
├────────────────────────────────────────────────────────────────┤
│ Agent surface                                                    │
│  packages/mcp-server    MCP tool surface (stdio)                 │
│  packages/agent-engine  Retrieval-grounded LLM agent loop        │
├────────────────────────────────────────────────────────────────┤
│ Domain                                                            │
│  packages/rag               Embedding + vector store + retriever │
│  packages/document-generator DOCX output with citations            │
│  packages/templates         Legal document templates              │
│  packages/legal-sources     Adapters for Turkish legal sources    │
│  packages/legal-dsl         Domain types (Statute, Article, Case) │
├────────────────────────────────────────────────────────────────┤
│ Infrastructure                                                    │
│  packages/auth          JWT (jose) + Argon2id + RBAC              │
│  packages/database      Drizzle ORM + PostgreSQL                  │
│  packages/observability Pino structured logging + metrics         │
│  packages/core          Result, errors, branded IDs               │
├────────────────────────────────────────────────────────────────┤
│ Cross-cutting                                                     │
│  packages/ui            React component library (Tailwind)        │
│  packages/config        Shared TS / ESLint presets                │
│  packages/test-utils    Vitest helpers (fake clock, mocks)        │
└────────────────────────────────────────────────────────────────┘
```

**Rules**

- Apps depend on packages. Packages never depend on apps.
- Domain packages do not depend on `apps/*` and should not depend on
  infrastructure unless explicitly required (e.g. `agent-engine` does not
  touch the DB).
- All external systems — LLM providers, vector stores, legal sources, mail,
  object storage — are wrapped by an adapter in the relevant package.
  A real implementation lives alongside a fixture/stub for tests and offline
  development.
- The web app is a thin client. **No legal logic is permitted in `apps/web`.**

## 3. The agent loop

The HukukOS agent (`packages/agent-engine`) is intentionally narrow:

```
User query
   │
   ▼
[retrieve]  ← HybridRetriever: lexical (sources) + semantic (vector store)
   │
   │  no hits? → REFUSE (SourceUnavailableError)
   │
   ▼
[reason]   ← LlmProvider.chat with grounded prompt
   │
   ▼
[answer]   ← Output is always { isDraft: true, steps: [...], citations: [...] }
```

The `LegalDraftAgent.run` method is the canonical reference. A trace is
returned with every step, the time it took, and the citations it surfaced.
Refusal is a first-class outcome — refusing to answer is preferred over
fabricating an answer.

## 4. Source grounding

Every legal claim in an output must be backed by a `LegalPassage` returned
from a `LegalSourceAdapter`. The flow:

1. A query hits the retriever.
2. The retriever calls each source's `search()` and merges with semantic
   hits from the vector store.
3. The agent's prompt lists the retrieved passages and instructs the model
   to cite them by `[N]`.
4. The output is post-validated: any `[N]` reference in the answer that is
   not in the retrieved set is **stripped** (TODO: post-validation step).
5. The document generator renders a `KAYNAKLAR` section with the verbatim
   quotes used.

Citation slots in templates (`Block['citation-slot']`) are an explicit,
auditable place to bind a real `Citation` into a document.

## 5. MCP surface

`packages/mcp-server` exposes four tools:

| Tool | Purpose |
|---|---|
| `hukukos_list_sources` | List registered source adapters |
| `hukukos_search` | Search sources for a query |
| `hukukos_draft` | Produce a source-grounded draft answer |
| `hukukos_list_templates` | List built-in templates |

The server runs over stdio (the canonical MCP transport) and is consumable
by Claude Desktop, Claude Code, and any MCP-compatible client.

## 6. Data model

The PostgreSQL schema in `packages/database` covers:

- `users` — identity and credentials
- `refresh_tokens` — persisted refresh tokens (revoke on rotation)
- `cases` — user-described legal matters
- `documents` — generated artifacts (always `is_draft = true` until finalized
  by a lawyer)

The `is_draft` column is a hard invariant: finalized documents live in a
separate table or system. Generated content never auto-finalizes.

## 7. Observability

- Structured logs via Pino (`packages/observability`).
- `requestId` propagated via `pino.stdTimeFunctions.isoTime` and
  `newRequestId()`.
- Metrics interface is a small, pluggable abstraction
  (`Metrics.counter/gauge/histogram/timing`) — the no-op default is
  appropriate for development; production wires Prometheus or OTel.

## 8. Deployment topology

A single docker-compose stack is provided for local development. In
production, the apps can be deployed independently:

- `apps/api` — long-running HTTP server (Fastify on Node 20+).
- `apps/web` — static build, served by any CDN or Node static host.
- `apps/worker` — long-running BullMQ consumer.
- `packages/mcp-server` — stdio process spawned by the MCP client.

## 9. What's intentionally NOT in this milestone

- Real network adapters for mevzuat.gov.tr / Yargıtay / Danıştay / AYM —
  the adapters are stubs with the right shape; production data sources
  need API keys, rate-limit handling, and caching.
- A real LLM provider — the `StubLlmProvider` is used by default; the
  container is wired to accept `anthropic` and `openai` as a follow-up.
- Authenticated user flows — JWT plumbing is in place; login/register
  endpoints are next.
- E2E tests — only unit tests in this milestone.

See [ADR-0001](./../decisions/0001-monorepo-architecture.md) for the
decisions that shaped this structure.
