# API Status

## What is implemented

- The API is a Fastify service with typed routes, OpenAPI output, request validation, health/readiness/metrics endpoints, request IDs, audit hooks, and structured logging.
- Major route families exist for matters, documents, sources, retrieval, agent runs, precedents, templates, audit logs, MCP tokens, and docs.
- Metrics and observability hooks are present in the runtime.
- The API test suite passed as part of the full workspace `pnpm test` run.

## What is partially implemented

- The auth middleware is explicitly a placeholder. It checks for a bearer header and user headers but does not verify token cryptography.
- The API container can initialize database-backed repositories, but several important runtime services still fall back to in-memory or fixture mode.
- Source management routes support listing and queuing sync, but not a full persisted ingestion lifecycle from API request to indexed corpus update.

## What is missing

- Verified JWT auth and DB-backed user loading.
- A real evidence API route and full evidence CRUD/upload lifecycle.
- A real export execution path for DOCX/PDF generation and download.
- Durable audit persistence beyond a placeholder `record()` implementation.

## Risks

- Placeholder auth is a production blocker.
- API responses can imply successful workflow initiation where only a queue acknowledgement or stub exists.
- Mixed fixture and no-db modes reduce confidence that all code paths have been exercised under realistic conditions.

## Recommended next actions

- Replace placeholder auth with `@hukukos/auth` token verification and a user repository.
- Implement evidence routes and bind them to storage, scanning, and DB tables.
- Wire export requests to worker jobs and artifact storage.
- Replace the placeholder audit service with persistent storage.

## Files inspected

- `apps/api/src/app.ts`
- `apps/api/src/index.ts`
- `apps/api/src/config.ts`
- `apps/api/src/container.ts`
- `apps/api/src/middleware/auth.ts`
- `apps/api/src/middleware/request-id.ts`
- `apps/api/src/middleware/observability.ts`
- `apps/api/src/middleware/audit.ts`
- `apps/api/src/routes/health.ts`
- `apps/api/src/routes/matters.ts`
- `apps/api/src/routes/documents.ts`
- `apps/api/src/routes/sources.ts`
- `apps/api/src/routes/retrieve.ts`
- `apps/api/src/routes/agent-runs.ts`
- `apps/api/src/routes/mcp-tokens.ts`
- `apps/api/src/routes/precedents.ts`
- `apps/api/src/openapi/spec.ts`

## Commands run

- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `sed -n` reads on API source files
- `rg -n "source sync|sync" apps/api/src packages/legal-sources/src packages/rag/src packages/agent-engine/src`

## Evidence

- `apps/api/src/middleware/auth.ts` states: placeholder auth accepts headers and does not cryptographically verify JWTs yet.
- `apps/api/src/container.ts` falls back to `StubLlmProvider`, fixture sources, in-memory vectors, and `InMemoryAgentRunStore`.
- `apps/api/src/routes/documents.ts` marks export as a stub and returns `status: 'queued'`.
- `apps/api/src/routes/sources.ts` logs `source sync queued` and returns `202`, but does not run a real sync in that handler.
- `pnpm test` passed for the API suite, which is positive, but does not override the production-readiness gaps above.

