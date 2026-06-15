# RAG and Sources Status

## What is implemented

- The RAG package is one of the most mature parts of the codebase. It includes retrieval APIs, retrieval candidates, ranking/scoring modules, vector search, full-text search, query expansion, audit helpers, and repositories.
- The legal sources package contains a connector framework with registry, caching, normalization, ingestion, sync state, and multiple bundled connector types.
- Connector coverage includes API JSON, sitemap, static HTML, static PDF, manual upload, local fixture, and a placeholder for official interactive search pages.
- The test surface here is strong:
  - `packages/rag`: `138 passed`
  - `packages/legal-sources`: `22 passed`

## What is partially implemented

- The default API container uses a fixture adapter and in-memory vector store, so production retrieval posture is not the same as package capability.
- Source sync exists conceptually and in connector APIs, but the public API route currently only queues/logs sync intent.

## What is missing

- A fully wired persistent ingestion and indexing path triggered from the API.
- Verified production vector and full-text backends in the default app runtime.
- A supported ingestion strategy for sources that only expose interactive official search UIs.

## Risks

- Retrieval quality can appear strong in tests while production data freshness and indexing remain underdeveloped.
- Official-source coverage is limited where the source has no stable public fetch surface.
- Product claims around “source sync” should be carefully scoped until the actual indexing pipeline is fully wired.

## Recommended next actions

- Wire `SourceRegistry.syncAll` or equivalent ingestion orchestration into the API/worker path.
- Back retrieval with persistent vector/full-text infrastructure in deployment docs and default production composition.
- Track unsupported official sources explicitly in product messaging and ops dashboards.

## Files inspected

- `packages/rag/src/retriever.ts`
- `packages/rag/src/pipeline/pipeline.ts`
- `packages/rag/src/api/service.ts`
- `packages/rag/src/audit/record.ts`
- `packages/rag/src/repositories/legal-source.repository.ts`
- `packages/rag/src/repositories/precedent.repository.ts`
- `packages/legal-sources/src/connectors/registry.ts`
- `packages/legal-sources/src/connectors/connector.ts`
- `packages/legal-sources/src/connectors/types.ts`
- `packages/legal-sources/src/connectors/impl/api-json.connector.ts`
- `packages/legal-sources/src/connectors/impl/sitemap.connector.ts`
- `packages/legal-sources/src/connectors/impl/static-pdf.connector.ts`
- `packages/legal-sources/src/connectors/impl/manual-upload.connector.ts`
- `packages/legal-sources/src/connectors/impl/official-search-page-placeholder.connector.ts`
- `apps/api/src/routes/sources.ts`
- `apps/api/src/container.ts`

## Commands run

- `pnpm test`
- `rg -n "source sync|sync" apps/api/src packages/legal-sources/src packages/rag/src packages/agent-engine/src`
- `sed -n '1,260p' apps/api/src/routes/sources.ts`
- `sed -n '1,260p' packages/legal-sources/src/connectors/impl/official-search-page-placeholder.connector.ts`

## Evidence

- `apps/api/src/routes/sources.ts` returns `202` and logs `source sync queued`.
- `packages/legal-sources/src/connectors/impl/official-search-page-placeholder.connector.ts` explicitly refuses automated fetch for interactive official search pages.
- `apps/api/src/container.ts` registers only a fixture source by default.
- The package-level tests indicate significant RAG maturity, but not full production ingestion wiring.

