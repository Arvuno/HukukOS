# Deployment Status

## What is implemented

- Production-oriented Dockerfiles and a production compose example exist for the main services.
- Deployment runbooks exist:
  - `docs/runbooks/deployment.md`
  - `docs/runbooks/env-vars.md`
  - `docs/runbooks/backup-restore.md`
  - `docs/runbooks/observability.md`
  - `docs/runbooks/incident-response.md`
  - `docs/runbooks/mcp-setup.md`
- Health checks and metrics endpoints are implemented across services.

## What is partially implemented

- Deployment artifacts are present, but the web build warning means the generated standalone bundle needs validation before treating it as production-ready.
- The deployment surface is stronger than the application completeness of auth, evidence, and export.
- Error tracking and queue dashboard are placeholders/foundations rather than finished operator systems.

## What is missing

- A fully validated production deployment path that proves container images boot correctly together and deliver all major product workflows.
- Production object storage and malware scanning.
- A complete background-job execution lifecycle for document export and source sync.

## Risks

- Shipping infrastructure assets before the application runtime gaps are closed can create false production confidence.
- The Next standalone warning may break the web image depending on how the missing traced file is used at runtime.

## Recommended next actions

- Run real Docker builds and startup smoke tests for `web`, `api`, `worker`, and `mcp-server`.
- Resolve the Next standalone artifact warning before release.
- Treat deployment readiness as blocked on auth, evidence, and export completion even though Dockerfiles exist.

## Files inspected

- `apps/api/Dockerfile`
- `apps/web/Dockerfile`
- `apps/worker/Dockerfile`
- `packages/mcp-server/Dockerfile`
- `docker-compose.prod.example.yml`
- `.dockerignore`
- `docs/runbooks/deployment.md`
- `docs/runbooks/env-vars.md`
- `docs/runbooks/backup-restore.md`
- `docs/runbooks/observability.md`
- `docs/runbooks/incident-response.md`
- `docs/runbooks/mcp-setup.md`
- `apps/web/next.config.ts`

## Commands run

- `pnpm build`
- `sed -n '1,220p' apps/web/next.config.ts`
- `sed -n` reads on deployment docs and Docker-related files

## Evidence

- Dockerfiles and compose example are present in the repository.
- `pnpm build` succeeded overall, but `apps/web` emitted a standalone copy warning with `ENOENT`.
- The runbooks add useful production-operability scaffolding, but code-level production blockers remain.

