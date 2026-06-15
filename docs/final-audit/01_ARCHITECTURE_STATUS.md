# Architecture Status

## What is implemented

- The repository is a clean monorepo with app boundaries in `apps/*` and reusable domain packages in `packages/*`.
- The domain split is sensible:
  - `legal-dsl` for legal data structures and scenarios
  - `rag` for retrieval and ranking
  - `agent-engine` for workflows and orchestration
  - `templates` and `document-generator` for output generation
  - `database`, `auth`, `storage`, and `observability` for shared infrastructure
- The documentation mirrors the code structure through `docs/architecture/overview.md`, `agent-engine.md`, `legal-dsl.md`, `rag.md`, `database.md`, `mcp.md`, and `legal-source-connectors.md`.
- `turbo.json` and root scripts provide a standard workspace build, test, lint, and typecheck workflow.

## What is partially implemented

- The architecture is ahead of runtime wiring in several places. The packages are real, but default app containers still use stubs or in-memory implementations for LLM, sources, vectors, audit, and agent run persistence.
- Some legacy/parallel route surfaces still exist, for example both `apps/api/src/routes/sources.ts` and `sources-legacy.ts`.
- The system supports both product and platform surfaces, but those surfaces are not equally complete. MCP and RAG are stronger than evidence and export.

## What is missing

- A fully persistent production runtime model. Key state still lives in memory or placeholders:
  - `InMemoryAgentRunStore`
  - fixture legal sources
  - in-memory vector store
  - placeholder audit recorder
- A complete end-to-end architecture for evidence ingestion, storage, scanning, and legal linkage.

## Risks

- The architecture can look production-ready from package boundaries alone while still failing real runtime expectations in critical paths.
- Because several production paths fall back to stubs, the system can pass local commands while masking missing operational guarantees.

## Recommended next actions

- Produce an architecture status matrix that distinguishes package completeness from app-runtime completeness.
- Remove or clearly deprecate parallel legacy routes.
- Replace default in-memory implementations in the API container with environment-driven production adapters.

## Files inspected

- `package.json`
- `pnpm-workspace.yaml`
- `turbo.json`
- `README.md`
- `docs/architecture/overview.md`
- `docs/architecture/agent-engine.md`
- `docs/architecture/legal-dsl.md`
- `docs/architecture/rag.md`
- `docs/architecture/database.md`
- `docs/architecture/mcp.md`
- `docs/architecture/legal-source-connectors.md`
- `apps/api/src/container.ts`
- `packages/agent-engine/src/index.ts`

## Commands run

- `find apps packages docs -maxdepth 2 -type d | sort`
- `find docs -maxdepth 2 -type f | sort`
- `pnpm typecheck`

## Evidence

- Root scripts define shared lifecycle commands for the whole monorepo.
- `apps/api/src/container.ts` wires `FixtureAdapter`, `InMemoryVectorStore`, `StubLlmProvider`, and `InMemoryAgentRunStore`.
- The architecture docs exist and align with the package layout, which is a strength.

