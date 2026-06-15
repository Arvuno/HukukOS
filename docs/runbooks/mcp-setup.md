# MCP Server — Setup & Operations Runbook

A practical guide to running `@hukukos/mcp-server` against a
HukukOS API instance, locally or in production.

## 1. Prerequisites

- Node.js ≥ 20
- A running HukukOS API (`@hukukos/api`) reachable over HTTP
- A `hkmcp_*` bearer token minted via `POST /v1/mcp/tokens`

## 2. Mint an MCP token

```bash
# From the API host
curl -X POST http://localhost:8132/v1/mcp/tokens \
  -H 'authorization: Bearer <user-jwt>' \
  -H 'content-type: application/json' \
  -d '{
    "label": "claude-desktop-dev",
    "ttlDays": 30,
    "allowedTools": []
  }'
```

The response includes the **raw token** in `raw`. Copy it now —
it is shown only once.

```json
{
  "id": "...",
  "label": "claude-desktop-dev",
  "prefix": "hkmcp_a1b2c3d4",
  "raw": "hkmcp_a1b2c3d4e5...",
  "allowedTools": [],
  "expiresAt": "2026-07-07T..."
}
```

> **Note**: `allowedTools: []` means the token is unrestricted. To
> restrict, pass a list of tool names — the API will reject any
> other tool invocation.

## 3. Environment variables

| Var | Default | Required | Description |
|-----|---------|----------|-------------|
| `HUKUKOS_API_URL` | `http://localhost:8132` | no | API base URL (no trailing slash) |
| `HUKUKOS_MCP_TOKEN` | — | **yes** | Bearer token from step 2 |
| `HUKUKOS_MCP_ORG_ID` | — | no | Force a specific org id |
| `HUKUKOS_MCP_RATE_PER_MIN` | `120` | no | Local rate limit |
| `HUKUKOS_MCP_HTTP_TIMEOUT_MS` | `30000` | no | Per-call HTTP timeout |
| `HUKUKOS_MCP_DEV` | `false` | no | Enable dev HTTP listener |
| `HUKUKOS_MCP_DEV_PORT` | `8133` | no | Dev HTTP port |
| `LOG_LEVEL` | `info` | no | pino log level |

## 4. Local dev mode (no Claude Desktop)

```bash
# 1. Build the package
cd packages/mcp-server
pnpm install
pnpm build

# 2. Start with the dev HTTP listener enabled
HUKUKOS_MCP_DEV=true \
HUKUKOS_API_URL=http://localhost:8132 \
HUKUKOS_MCP_TOKEN=hkmcp_xxx \
pnpm dev
```

`pnpm dev` is equivalent to:

```bash
HUKUKOS_MCP_DEV=true node dist/cli.js
```

The dev listener exposes:

- `GET  /healthz`
- `GET  /tools` — list 15 tools with JSON-Schema
- `POST /tools/:name` — call a tool with JSON body
- `GET  /resources` — list 4 resource templates
- `GET  /resource?uri=…` — read a resource by URI
- `GET  /prompts` — list 5 prompts
- `POST /prompts/:name` — render a prompt

Test it:

```bash
# Health check
curl -s http://localhost:8133/healthz

# List tools
curl -s http://localhost:8133/tools | jq '.tools | length'
# => 15

# Create a matter
curl -s -X POST http://localhost:8133/tools/hukukos_create_matter \
  -H 'content-type: application/json' \
  -d '{"title":"Test"}'
```

## 5. Claude Desktop config

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "hukukos": {
      "command": "npx",
      "args": ["-y", "@hukukos/mcp-server"],
      "env": {
        "HUKUKOS_API_URL": "http://localhost:8132",
        "HUKUKOS_MCP_TOKEN": "hkmcp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

Or, if you have the package linked locally:

```json
{
  "mcpServers": {
    "hukukos": {
      "command": "node",
      "args": ["/path/to/HukukOS/packages/mcp-server/dist/cli.js"],
      "env": {
        "HUKUKOS_API_URL": "http://localhost:8132",
        "HUKUKOS_MCP_TOKEN": "hkmcp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

Restart Claude Desktop. You should see 15 tools, 4 resources, and
5 prompts under the HukukOS server.

## 6. Production deployment

### 6.1 Container

The MCP server is a single Node.js process. A minimal Dockerfile:

```dockerfile
FROM node:20-slim
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/mcp-server packages/mcp-server
RUN corepack enable && pnpm install --frozen-lockfile --filter @hukukos/mcp-server...
RUN pnpm --filter @hukukos/mcp-server build
ENV NODE_ENV=production
CMD ["node", "packages/mcp-server/dist/cli.js"]
```

Run:

```bash
docker run -i --rm \
  -e HUKUKOS_API_URL=https://api.hukukos.example.com \
  -e HUKUKOS_MCP_TOKEN=hkmcp_xxx \
  hukukos/mcp-server:latest
```

> **Note**: the MCP server speaks stdio. Run it as the **only**
> process in the container, and configure the host to attach to
> its stdin/stdout.

### 6.2 systemd

```ini
[Unit]
Description=HukukOS MCP Server
After=network.target

[Service]
Type=simple
User=hukukos
EnvironmentFile=/etc/hukukos/mcp.env
ExecStart=/usr/bin/node /opt/hukukos/packages/mcp-server/dist/cli.js
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

The MCP server is a long-lived process; its lifetime is governed
by the host (Claude Desktop) which owns the stdio streams.

## 7. Health checks

There is no native MCP `health` request. To verify the server:

1. **Stdio ping** — the host opens the stdio streams and
   immediately receives a `notifications/message` from the server.
2. **Dev HTTP** — `curl http://localhost:8133/healthz` (only
   available when `HUKUKOS_MCP_DEV=true`).
3. **API-side audit** — every MCP call shows up in the
   `audit_logs` table; a missing log entry means the server never
   reached the API.

## 8. Common failure modes

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `UNAUTHORIZED` from every tool | Token expired or revoked | Re-mint via `POST /v1/mcp/tokens` |
| `FORBIDDEN` | Token's `allowedTools` excludes the tool | Mint a new token with an empty list |
| `RATE_LIMITED` | Local limiter (120/min) or API limit (600/min) | Wait, then re-call |
| `NOT_FOUND` on a workflow tool | The agent engine doesn't have the workflow | Register it in `@hukukos/agent-engine` |
| Stdio closes immediately | Wrong `command`/`args` in Claude Desktop config | Check `claude_desktop_config.json` |
| `TIMEOUT` on long runs | 10s poll window; run is still going | Re-call with the same `matterId` |

## 9. Rotation

1. Mint a new token (`POST /v1/mcp/tokens`).
2. Update the host's env (`claude_desktop_config.json` or container env).
3. Restart the host / container.
4. Revoke the old token (`DELETE /v1/mcp/tokens/:id`).

Old tokens stay valid until revoked; the API does not enforce
"latest only".

## 10. See also

- [`docs/architecture/mcp.md`](../architecture/mcp.md) — full architecture
- [`packages/mcp-server/README.md`](../../packages/mcp-server/README.md) — quick-start
- [`examples/claude-desktop-config.json`](../../examples/claude-desktop-config.json) — copy-paste
- [`examples/agent-usage.md`](../../examples/agent-usage.md) — agent workflows
