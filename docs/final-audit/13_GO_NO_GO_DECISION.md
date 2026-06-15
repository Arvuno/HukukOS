# GO / NO-GO Decision

## Decision

- MVP demo readiness: `GO`, with caveats.
- Real users readiness: `NO-GO`.
- Production readiness: `NO-GO`.

## What is implemented

- The repository is structurally solid, command-clean enough to evaluate, and strong in its core package architecture.
- Retrieval, agent workflow scaffolding, template logic, document-generation packages, and MCP are credible and test-backed.
- Deployment and ops documentation are now present and useful.

## What is partially implemented

- Several end-user flows can be demonstrated but should be treated as guided/demo flows, not production commitments.
- Auth, export, source sync, and evidence handling are present as surfaces but not complete as production systems.

## What is missing

- Verified auth
- Complete evidence pipeline
- Real export delivery
- Durable agent persistence
- Production object storage and malware scanning
- CI-enforced database validation

## Risks

- The largest risks are not cosmetic. They affect security, data handling, and trustworthiness.
- Because many commands pass, the product can look ready from a distance while still failing real-user expectations in critical workflows.

## Recommended next actions

- Do not onboard real users until the production blockers below are closed.
- Limit any near-term demo to scripted flows that avoid evidence upload, real export promises, and production auth claims.

## Files inspected

- `apps/api/src/middleware/auth.ts`
- `apps/api/src/routes/documents.ts`
- `apps/api/src/routes/sources.ts`
- `apps/api/src/container.ts`
- `packages/database/src/repositories/evidence.ts`
- `packages/database/src/repositories/evidence-checklist.ts`
- `packages/storage/src/s3-adapter.ts`
- `packages/storage/src/malware-scanner.ts`
- `.github/workflows/ci.yml`
- `apps/web/src/lib/auth/session.ts`
- `packages/auth/src/rbac.ts`

## Commands run

- `pnpm install`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`

## Evidence

- API auth is explicitly placeholder-based and does not verify JWTs.
- Evidence repositories are not implemented, and there is no evidence API route file.
- Export is a stub that returns `queued` and no `downloadUrl`.
- Source sync route acknowledges intent but does not perform a real sync in that handler.
- CI lint is non-blocking.
- Database tests were skipped in the required run.
- Web build emitted a standalone artifact warning.
