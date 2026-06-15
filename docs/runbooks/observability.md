# Observability Runbook

## Health endpoints

| Service      | Endpoint                               |
| ------------ | -------------------------------------- |
| `api`        | `/health`, `/health/ready`, `/metrics` |
| `web`        | `/health`                              |
| `worker`     | `/health`, `/metrics`                  |
| `mcp-server` | `/health`, `/metrics`                  |

## Structured logs

Current log streams:

- request logs
- agent run logs
- source sync logs
- retrieval run logs
- document generation logs
- MCP tool usage logs

Each log line is JSON via Pino in production. Correlation fields include:

- `service`
- `env`
- `requestId` where applicable
- resource identifiers such as `matterId`, `runId`, `sourceId`, `documentId`, `jobId`, `tool`

## Metrics

Current metrics include:

- `http_requests_total`
- `http_request_duration_ms`
- `agent_runs_total`
- `retrieval_runs_total`
- `source_sync_runs_total`
- `document_generation_runs_total`
- `worker_jobs_total`
- `worker_job_duration_ms`
- `mcp_tool_calls_total`
- `mcp_tool_duration_ms`
- `process_uptime_seconds`
- `process_resident_memory_bytes`
- `process_heap_used_bytes`

## Alerting suggestions

- readiness endpoint non-200 for 2 consecutive checks
- sustained 5xx increase on `api`
- worker job failures above normal baseline
- MCP tool exceptions or rate-limit spikes
- backup job failure

## Queue dashboard placeholder

`docker-compose.prod.example.yml` includes an `ops` profile with a static queue dashboard placeholder. Replace it with an authenticated BullMQ dashboard before relying on it for operations.
