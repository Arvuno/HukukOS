# Environment Variables

## Shared

| Variable                 | Required | Purpose                                  |
| ------------------------ | -------- | ---------------------------------------- |
| `NODE_ENV`               | yes      | `development`, `test`, or `production`   |
| `LOG_LEVEL`              | yes      | Structured log level                     |
| `METRICS_ENABLED`        | no       | Enables metrics emission where supported |
| `ERROR_TRACKING_ADAPTER` | no       | `noop` or `placeholder`                  |
| `ERROR_TRACKING_DSN`     | no       | Placeholder error tracking DSN           |

## API

| Variable                   | Required    | Purpose                                |
| -------------------------- | ----------- | -------------------------------------- |
| `PORT`                     | no          | API listen port, default `8132`        |
| `HOST`                     | no          | API bind host, default `0.0.0.0`       |
| `DATABASE_URL`             | recommended | Postgres connection string             |
| `REDIS_URL`                | recommended | Redis connection string                |
| `CORS_ORIGINS`             | yes         | Comma-separated allowed origins        |
| `JWT_SECRET`               | yes         | Access token signing secret            |
| `JWT_EXPIRES_IN`           | no          | Access token TTL                       |
| `REFRESH_TOKEN_SECRET`     | yes         | Refresh token signing secret           |
| `REFRESH_TOKEN_EXPIRES_IN` | no          | Refresh token TTL                      |
| `REQUEST_LOG_ENABLED`      | no          | Enables per-request completion logs    |
| `LLM_PROVIDER`             | no          | `stub`, `anthropic`, or `openai`       |
| `ANTHROPIC_API_KEY`        | conditional | Required when `LLM_PROVIDER=anthropic` |
| `OPENAI_API_KEY`           | conditional | Required when `LLM_PROVIDER=openai`    |

## Web

| Variable                | Required | Purpose                                            |
| ----------------------- | -------- | -------------------------------------------------- |
| `PORT`                  | no       | Web listen port, default `8131`                    |
| `NEXT_PUBLIC_API_URL`   | yes      | Browser-visible API base URL                       |
| `NEXT_PUBLIC_APP_NAME`  | no       | UI app name                                        |
| `NEXT_PUBLIC_USE_MOCKS` | no       | Local-only mock toggle; keep `false` in production |

## Worker

| Variable             | Required | Purpose                                        |
| -------------------- | -------- | ---------------------------------------------- |
| `REDIS_URL`          | yes      | BullMQ Redis connection string                 |
| `WORKER_CONCURRENCY` | no       | Concurrent job count                           |
| `ARTIFACT_DIR`       | yes      | Filesystem path for generated artifacts        |
| `HEALTH_PORT`        | no       | Worker health/metrics listener, default `8134` |

## MCP server

| Variable                      | Required | Purpose                                      |
| ----------------------------- | -------- | -------------------------------------------- |
| `HUKUKOS_API_URL`             | yes      | Internal API base URL                        |
| `HUKUKOS_MCP_TOKEN`           | yes      | Bearer token for API access                  |
| `HUKUKOS_MCP_ORG_ID`          | no       | Optional forced org scope                    |
| `HUKUKOS_MCP_RATE_PER_MIN`    | no       | Per-process tool call limit                  |
| `HUKUKOS_MCP_HTTP_TIMEOUT_MS` | no       | Upstream API timeout                         |
| `HUKUKOS_MCP_DEV`             | no       | Dev HTTP tool surface toggle                 |
| `HUKUKOS_MCP_DEV_PORT`        | no       | Dev HTTP tool surface port                   |
| `HUKUKOS_MCP_HEALTH_PORT`     | no       | Health/metrics listener port, default `8135` |

## Ops placeholders

| Variable                  | Required | Purpose                                                              |
| ------------------------- | -------- | -------------------------------------------------------------------- |
| `QUEUE_DASHBOARD_ENABLED` | no       | Indicates whether the queue dashboard placeholder should be replaced |
| `QUEUE_DASHBOARD_PORT`    | no       | Placeholder queue dashboard port                                     |

Use `.env.example` as the source of truth for non-secret defaults. Do not store production secrets in any committed `.env` file.
