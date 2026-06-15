# Deployment Runbook

## Scope

This runbook covers production deployment of:

- `web`
- `api`
- `worker`
- `mcp-server`

The reference setup in this repository is:

- per-app production Dockerfiles
- `docker-compose.prod.example.yml`
- `.env.example` with placeholder values only

## Prerequisites

- Docker Engine with Compose v2
- TLS termination in front of `web` and `api`
- A secrets manager or environment injection layer for production secrets
- PostgreSQL 16
- Redis 7
- A non-placeholder `HUKUKOS_MCP_TOKEN` if `mcp-server` is enabled

## First deploy

1. Copy `.env.example` to `.env`.
2. Replace all placeholder values with production secrets and URLs.
3. Review `apps/*/.env.example` and `packages/mcp-server/.env.example` for app-specific variables.
4. Build and start the stack:

```bash
docker compose -f docker-compose.prod.example.yml --env-file .env build
docker compose -f docker-compose.prod.example.yml --env-file .env up -d
```

5. Verify health:

```bash
curl -fsS http://127.0.0.1:8132/health
curl -fsS http://127.0.0.1:8132/health/ready
curl -fsS http://127.0.0.1:8131/health
curl -fsS http://127.0.0.1:8134/health
curl -fsS http://127.0.0.1:8135/health
```

## Rolling update

1. Take a fresh database backup.
2. Build new images.
3. Deploy `api` first, then `worker`, then `web`, then `mcp-server`.
4. Watch `/health`, `/health/ready`, `/metrics`, and structured logs during rollout.
5. If error rate or readiness regresses, roll back to the previous image tags immediately.

## Rollback

1. Re-deploy the previous known-good image tags.
2. Restart `worker` after `api` rollback if request or queue payload shapes changed.
3. Restore the database only if a migration or write path corrupted production data.

## MCP deployment guide

- `mcp-server` is a stdio-facing process with an auxiliary health/metrics HTTP listener.
- Set `HUKUKOS_API_URL` to the internal API base URL.
- Mint `HUKUKOS_MCP_TOKEN` from the API and scope it to the intended tenant or organization.
- Do not expose stdio directly over the public internet.
- Expose only the health/metrics port if needed for orchestration.
- Treat the MCP token like any other credential: rotate it, store it in a secrets manager, and do not write it to logs.

## Production readiness checklist

- [ ] `.env` contains no placeholder secrets
- [ ] `JWT_SECRET` and `REFRESH_TOKEN_SECRET` are unique high-entropy values
- [ ] `NEXT_PUBLIC_API_URL` points at the production API origin
- [ ] `CORS_ORIGINS` is restricted to trusted origins
- [ ] database backups are scheduled and tested
- [ ] log aggregation is connected to `stdout`
- [ ] `/metrics` is scraped for `api`, `worker`, and `mcp-server`
- [ ] health endpoints are wired into the orchestrator
- [ ] `HUKUKOS_MCP_TOKEN` is provisioned if `mcp-server` is enabled
- [ ] queue dashboard placeholder is either disabled or replaced with an authenticated dashboard

## Security checklist

- [ ] real secrets are injected externally, never committed
- [ ] `NODE_ENV=production` for all services
- [ ] HTTPS termination is enabled upstream
- [ ] only required ports are exposed publicly
- [ ] internal service-to-service traffic is limited by network policy or firewall rules
- [ ] MCP token scope and rotation policy are documented
- [ ] database and Redis are not exposed publicly without an access-control layer
- [ ] `/metrics` exposure is restricted to trusted networks or a scraper
