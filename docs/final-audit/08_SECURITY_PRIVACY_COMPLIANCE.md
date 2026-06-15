# Security, Privacy, and Compliance Status

## What is implemented

- The web app sets baseline HTTP security headers in `apps/web/next.config.ts`.
- The API has request IDs, audit hooks, structured logging, rate limiting, health endpoints, and metrics.
- `@hukukos/auth` includes RBAC permissions and JWT signing/verification helpers.
- `@hukukos/storage` includes path safety and local file metadata hashing.

## What is partially implemented

- The auth foundation exists in packages, but the API trust boundary still relies on placeholder headers.
- Error tracking is present as an adapter abstraction, not a finished production integration.
- Malware scanning is abstracted correctly, but the shipped implementation is passthrough-only.

## What is missing

- Production-grade authentication enforcement.
- Production malware scanning.
- Production object storage support.
- A complete privacy posture for uploaded evidence and generated documents, including durable audit policy and retention controls that are enforced in runtime code.

## Risks

- Placeholder auth is the most serious security blocker in the repository.
- Evidence handling is incomplete for a legal product because there is no real scan-and-store production path.
- Role mismatch between web and API increases the chance of authorization defects.
- The repo contains “production readiness” improvements, but security-critical paths still depend on placeholders or stubs.

## Recommended next actions

- Make JWT verification mandatory in the API and reject header-only identity.
- Implement S3-compatible storage and a real malware scanner integration.
- Unify role definitions across frontend and backend.
- Add security regression tests for auth bypass, role enforcement, artifact access, and MCP token misuse.

## Files inspected

- `apps/web/next.config.ts`
- `apps/api/src/middleware/auth.ts`
- `apps/api/src/middleware/rate-limit.ts`
- `apps/api/src/middleware/request-id.ts`
- `apps/api/src/middleware/audit.ts`
- `packages/auth/src/rbac.ts`
- `packages/auth/src/jwt.ts`
- `packages/storage/src/local-disk-adapter.ts`
- `packages/storage/src/s3-adapter.ts`
- `packages/storage/src/malware-scanner.ts`
- `docs/runbooks/env-vars.md`
- `docs/runbooks/incident-response.md`
- `docs/runbooks/observability.md`

## Commands run

- `pnpm lint`
- `pnpm typecheck`
- `sed -n '1,220p' packages/auth/src/rbac.ts`
- `sed -n '1,220p' packages/auth/src/jwt.ts`
- `sed -n '1,220p' apps/api/src/middleware/auth.ts`
- `sed -n '1,240p' packages/storage/src/s3-adapter.ts`
- `sed -n '1,220p' packages/storage/src/malware-scanner.ts`

## Evidence

- `apps/api/src/middleware/auth.ts`: token body is not cryptographically verified yet.
- `packages/storage/src/s3-adapter.ts`: every method throws `NotImplementedError`.
- `packages/storage/src/malware-scanner.ts`: `PassThroughScanner` returns `status: 'clean'` and notes production must swap to a real scanner.
- `packages/auth/src/rbac.ts` defines only `admin`, `lawyer`, `user`, and `agent`.
- `apps/web/src/lib/auth/session.ts` defines a different role vocabulary.

