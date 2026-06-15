# `@hukukos/mcp-server`

A [Model Context Protocol](https://modelcontextprotocol.io) server
that exposes HukukOS's legal capabilities to MCP-compatible agents
(Claude Desktop, IDE plugins, custom agents).

## Quick start

```bash
# 1. Build
pnpm install
pnpm --filter @hukukos/mcp-server build

# 2. Mint a token against a running HukukOS API
TOKEN=$(curl -s -X POST http://localhost:8132/v1/mcp/tokens \
  -H 'authorization: Bearer <user-jwt>' \
  -H 'content-type: application/json' \
  -d '{"label":"claude-desktop","ttlDays":30}' | jq -r .raw)

# 3. Start the MCP server (stdio transport)
HUKUKOS_API_URL=http://localhost:8132 \
HUKUKOS_MCP_TOKEN=$TOKEN \
node packages/mcp-server/dist/cli.js
```

For Claude Desktop, see
[`examples/claude-desktop-config.json`](../../examples/claude-desktop-config.json).

For local debugging, run with the dev HTTP listener:

```bash
HUKUKOS_MCP_DEV=true HUKUKOS_API_URL=http://localhost:8132 HUKUKOS_MCP_TOKEN=$TOKEN \
  pnpm --filter @hukukos/mcp-server dev

# In another terminal
curl -s http://localhost:8133/tools | jq '.tools | length'
# => 15
```

## What you get

- **15 tools** — matter CRUD, intake, classification, retrieval,
  document generation, validation, export, evidence checklist,
  lawyer review.
- **4 resources** — `hukukos://matters/:id`, `…/documents/:id`,
  `…/sources/:id`, `…/templates/:id`.
- **5 prompts** — `citizen_intake_prompt`, `lawyer_review_prompt`,
  `precedent_research_prompt`, `petition_drafting_prompt`,
  `legal_source_validation_prompt`.

Every tool returns a structured envelope:

```typescript
{ ok: true, data: T, confidence: number, warnings: string[], sources?: CitationRef[], meta?: {...} }
```

on failure:

```typescript
{ ok: false, error: { code: string, message: string, status?: number, details?: unknown }, data: null, confidence: 0, warnings: string[] }
```

## Architecture

The MCP server is a thin pass-through to the HukukOS REST API
(`@hukukos/api`). It does **not** duplicate business logic.

```
agent → MCP server (stdio) → HukukOS API → database / LLM / sources
                       ↑
                  bearer token + org id
```

See [`docs/architecture/mcp.md`](../../docs/architecture/mcp.md)
for the full architecture, the security model, and the failure
modes.

## Operations

See [`docs/runbooks/mcp-setup.md`](../../docs/runbooks/mcp-setup.md)
for the operator runbook (env vars, container deployment,
rotation).

## Tests

```bash
pnpm --filter @hukukos/mcp-server test       # 140 tests
pnpm --filter @hukukos/mcp-server typecheck # 0 errors
```

## License

Private — HukukOS internal.
