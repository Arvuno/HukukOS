# Next Roadmap

## What is implemented

- The current codebase gives a strong foundation for an incremental hardening roadmap. The architecture does not need a rewrite.

## What is partially implemented

- Several foundation packages are already ready to support the next phase once runtime wiring is completed.

## What is missing

- A prioritized release-hardening plan tied to explicit readiness gates.

## Risks

- Without a strict sequence, the team can continue adding surface area while the highest-risk runtime gaps remain open.

## Recommended next actions

- Phase 1: Production blockers
  - Replace placeholder API auth with JWT verification and DB-backed user loading.
  - Unify role definitions across web and backend.
  - Implement evidence routes and repositories.
  - Implement production object storage and malware scanning.
  - Wire real document export through worker and storage.
- Phase 2: Reliability
  - Add persistent agent run storage.
  - Wire real source sync and indexing orchestration.
  - Run database integration tests in CI.
  - Make lint blocking in CI.
  - Resolve the Next standalone build warning.
- Phase 3: Operational hardening
  - Add Docker startup smoke tests.
  - Add alerting dashboards for request, agent, source-sync, retrieval, document-generation, and MCP tool metrics.
  - Add token rotation and scope enforcement for MCP.
- Phase 4: Product polish
  - Hide incomplete UI flows until backend support is complete.
  - Add explicit user-facing status for queued jobs and generated artifacts.

## Files inspected

- `apps/api/src/container.ts`
- `apps/api/src/middleware/auth.ts`
- `apps/api/src/routes/documents.ts`
- `apps/api/src/routes/sources.ts`
- `packages/storage/src/s3-adapter.ts`
- `packages/storage/src/malware-scanner.ts`
- `.github/workflows/ci.yml`
- `apps/web/next.config.ts`

## Commands run

- `pnpm install`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`

## Evidence

- The build and test baseline is close enough that this is a hardening roadmap, not a rescue rewrite.
- The missing pieces are concentrated in production runtime concerns rather than core package architecture.

