# Product Gaps

## What is implemented

- HukukOS has a credible product skeleton for:
  - legal matter management
  - legal-source retrieval
  - precedent-oriented workflows
  - document drafting
  - MCP access
  - deployment/ops documentation

## What is partially implemented

- The product can likely support a guided MVP demo, especially around legal source retrieval, matter drafting flows, and MCP tool demonstrations.
- Several critical “user believes this is real” flows are only partially implemented:
  - auth
  - source sync
  - document export
  - evidence handling
  - durable agent history

## What is missing

- Real evidence upload and review flow.
- Real downloadable document exports.
- Persistent agent history and audit trail.
- Production-grade auth and role alignment.
- Full database-backed validation of data-critical flows in CI.

## Risks

- Users may assume evidence, export, and auth are ready because the UI and API surface exist.
- Legal-tech credibility depends heavily on provenance, evidence handling, and auditability, which are precisely the weakest runtime areas today.

## Recommended next actions

- Narrow the MVP promise to the flows that are truly complete.
- Explicitly hide or mark incomplete flows in the UI/API until they are finished.
- Prioritize evidence, export, auth, and persistence over new feature expansion.

## Files inspected

- `apps/web/src/app/*`
- `apps/api/src/routes/documents.ts`
- `apps/api/src/routes/sources.ts`
- `apps/api/src/middleware/auth.ts`
- `packages/database/src/repositories/evidence.ts`
- `packages/database/src/repositories/evidence-checklist.ts`
- `packages/storage/src/s3-adapter.ts`
- `packages/storage/src/malware-scanner.ts`
- `packages/agent-engine/src/index.ts`

## Commands run

- `find apps/web/src/app -maxdepth 3 -type f | sort`
- `rg -n "evidence" apps/api/src packages/storage/src packages/database/src packages/legal-dsl/src packages/agent-engine/src`
- `pnpm test`
- `pnpm build`

## Evidence

- There is no `apps/api/src/routes/evidence.ts`.
- Evidence repositories are skeletons with `placeholder()` methods.
- Document export returns `status: 'queued'` and `downloadUrl: null`.
- Source sync returns `202` and logs queue intent, but the route itself does not execute ingestion.
- The worker has no tests in the required run.

