# HukukOS MCP Server — Architecture

**Status:** v0.1
**Package:** `packages/mcp-server`
**Owner:** Platform / Agent Surface team

## 1. Purpose

The HukukOS MCP server is the bridge between the HukukOS REST API
(`@hukukos/api`) and external AI agents that speak the
[Model Context Protocol](https://modelcontextprotocol.io) (Claude
Desktop, MCP-compatible IDEs, custom agents).

It exposes **15 tools**, **4 resources**, and **5 prompts** that
let an agent drive a HukukOS matter end-to-end:

```
intake  →  classify  →  extract_facts  →  missing_questions
                                                 ↓
                       retrieve  ←  evidence_checklist
                          ↓
                  generate_petition_draft
                          ↓
                      validate_draft
                          ↓
                  export_document (DOCX/PDF)
```

## 2. Non-goals

- The MCP server does **not** run its own agent, LLM, vector store,
  or document generator. Every capability is delegated to the
  HukukOS API.
- The MCP server does **not** store or persist any data of its
  own. It is a stateless pass-through.
- The MCP server does **not** issue tokens. Tokens are minted by
  `POST /v1/mcp/tokens` on the API and supplied to the server via
  the `HUKUKOS_MCP_TOKEN` environment variable.

## 3. Module map

```
packages/mcp-server/
├── src/
│   ├── cli.ts            — `hukukos-mcp-server` binary entry
│   ├── index.ts          — public exports
│   ├── server.ts         — createHukukosMcpServer factory
│   ├── config.ts         — env loading (Zod-validated)
│   ├── api-client.ts     — authenticated HTTP client
│   ├── result.ts         — McpToolResult<T> envelope
│   ├── errors.ts         — typed error mapping
│   ├── rate-limit.ts     — in-process sliding-window limiter
│   ├── resources.ts      — 4 hukukos:// resources
│   ├── prompts.ts        — 5 prompts
│   ├── dev-http.ts       — local dev HTTP surface
│   └── tools/
│       ├── registry.ts   — ToolRegistry + zodToInputSchema
│       ├── matter.ts     — create / get / update
│       ├── intake.ts     — classify / extract_facts / missing_questions
│       ├── retrieval.ts  — search_legislation / search_precedents / retrieve / explain_sources
│       ├── document.ts   — generate_petition_draft / validate_draft / export_document
│       ├── review.ts     — generate_evidence_checklist / lawyer_review_notes
│       └── index.ts      — registerAllTools(reg)
├── tests/                — 140 tests across 9 files
├── package.json          — bin: hukukos-mcp-server
└── README.md             — quick-start
```

## 4. Data flow

```
+-------------------+    stdio (MCP)    +-----------------------+
|  Claude Desktop   | <---------------> |  hukukos-mcp-server   |
|  (or other host)  |                   |  (this package)       |
+-------------------+                   +-----------+-----------+
                                                   |
                                          bearer token + X-Org-Id
                                                   v
                                       +-----------+-----------+
                                       |  HukukOS API          |
                                       |  /v1/*                |
                                       +-----------+-----------+
                                                   |
                                       audit, rate-limit, auth
                                       (on the API side)
```

Every tool call:

1. Passes through a per-process sliding-window rate limiter
   (`@hukukos/mcp-server/rate-limit.ts`).
2. Has its `arguments` validated by a Zod schema.
3. Hits the HukukOS API via `HukukosApiClient` (native `fetch`,
   AbortController-based timeout).
4. Returns a `McpToolResult<T>` envelope to the host.

## 5. Tool contract

All 15 tools accept and return **structured data**. The shape is:

```typescript
type McpResult<T> =
  | { ok: true; data: T; confidence: number; warnings: string[]; sources?: CitationRef[]; meta?: McpToolResultMeta }
  | { ok: false; error: { code: McpErrorCode; message: string; details?: unknown; status?: number }; data: null; confidence: 0; warnings: string[] };
```

### 5.1 The 15 tools

| # | Tool | API | Notes |
|---|------|-----|-------|
| 1 | `hukukos_create_matter` | `POST /v1/matters` | Returns `{id, status}` |
| 2 | `hukukos_get_matter` | `GET /v1/matters/:id` | Returns full matter |
| 3 | `hukukos_update_matter` | `PATCH /v1/matters/:id` | Replaces the DSL |
| 4 | `hukukos_classify_issue` | `POST /v1/matters/:id/agent-runs` (workflow=classify) | Polls for ≤10s |
| 5 | `hukukos_extract_facts` | `POST /v1/matters/:id/agent-runs` (workflow=extract_facts) | Polls for ≤10s |
| 6 | `hukukos_generate_missing_questions` | `POST /v1/matters/:id/agent-runs` (workflow=missing_questions) | Polls for ≤10s |
| 7 | `hukukos_search_legislation` | `POST /v1/matters/:id/retrieve` | Returns passages + citations |
| 8 | `hukukos_search_precedents` | `POST /v1/matters/:id/retrieve` | Court-level warning emitted |
| 9 | `hukukos_retrieve_for_matter` | `POST /v1/matters/:id/retrieve` | Hybrid / lexical / semantic |
| 10 | `hukukos_generate_petition_draft` | `POST /v1/matters/:id/documents` | Returns new draft |
| 11 | `hukukos_validate_draft` | `POST /v1/matters/:id/agent-runs` (workflow=validate_draft) | Returns `passed: bool` |
| 12 | `hukukos_generate_evidence_checklist` | `POST /v1/matters/:id/agent-runs` (workflow=evidence_checklist) | Returns runId + output |
| 13 | `hukukos_export_document` | `POST /v1/documents/:id/export` | Returns base64 |
| 14 | `hukukos_explain_sources` | `GET /v1/sources/:id` | Metadata-only, conf=0.3 |
| 15 | `hukukos_lawyer_review_notes` | `POST /v1/matters/:id/agent-runs` (workflow=lawyer_review) | Recorded into the matter's event log |

### 5.2 Confidence & warnings

Per the spec, **every successful tool result includes a `confidence`
number in `[0, 1]` and a `warnings: string[]` array**. The MCP
server does not generate these from thin air — it pulls them from
the API's `confidence` and `warnings` fields, and adds its own
caveats when the API is silent:

- `hukukos_search_legislation` and `hukukos_search_precedents` add
  a warning that the retriever does not currently filter by source
  type or court level.
- `hukukos_explain_sources` is metadata-only and carries
  `confidence: 0.3`.
- `hukukos_export_document` always warns that the payload is
  base64 and must be decoded.
- Any agent-run that doesn't complete within the 10s poll window
  returns `stillRunning: true` and adds a warning.

## 6. Resources

4 resources, all read-only, all addressed by `hukukos://` URIs:

| URI template | Resolves to |
|--------------|-------------|
| `hukukos://matters/{id}` | `GET /v1/matters/:id` |
| `hukukos://documents/{id}` | `GET /v1/documents/:id` |
| `hukukos://sources/{id}` | `GET /v1/sources/:id` |
| `hukukos://templates/{id}` | `GET /v1/templates/:id` |

Unsupported URIs return a JSON `{"error": "Unsupported URI scheme: ..."}` resource — the host can surface that to the user.

## 7. Prompts

5 prompts, all static templates, none of which call the API:

| Name | Purpose |
|------|---------|
| `citizen_intake_prompt` | Drive a citizen interview end-to-end |
| `lawyer_review_prompt` | Lawyer review checklist + decision recording |
| `precedent_research_prompt` | Structured precedent search |
| `petition_drafting_prompt` | Draft a petition, validate, export |
| `legal_source_validation_prompt` | Verify a source's authority + reachability |

## 8. Security

### 8.1 Authentication

Every call from the MCP server to the API carries:

- `Authorization: Bearer <HUKUKOS_MCP_TOKEN>` — minted by `POST
  /v1/mcp/tokens` on the API. The raw token is shown ONCE in the
  create response; subsequent reads return only a prefix.
- `X-Organization-Id: <uuid>` — optional. When set, the API
  enforces org-scope on every call. When unset, the token's own
  org scope is used.

The token is never echoed in logs: `redactConfig()` strips it to
the first 8 characters followed by `…(redacted)`.

### 8.2 Audit

The API logs every call (`action` + `resourceKind` + `resourceId`
+ `details`) to its `audit_logs` table. The MCP server does not
duplicate this — it relies on the API.

### 8.3 Rate limiting

A two-layer approach:

1. **API side**: per-principal budget (default 600 req/min). The
   MCP server is just another principal.
2. **MCP side**: in-process sliding-window limiter
   (`HUKUKOS_MCP_RATE_PER_MIN`, default 120 req/min per token
   prefix). This is a local safety net; the API limit is
   authoritative.

When the local limiter rejects, the tool returns a structured
`RATE_LIMITED` error with the `resetAt` timestamp — never throws.

### 8.4 No SQL / no raw queries

The MCP server has no database access. It cannot execute arbitrary
SQL or shell commands. Every operation is a typed call to a
specific API endpoint.

### 8.5 No secrets in transit

- The MCP server never writes the bearer token to disk.
- `redactConfig()` is called before any startup banner.
- The export tool's `dataBase64` is the only "large payload"
  surface; the structured envelope makes it explicit that the
  caller must decode it.

## 9. Failure modes

| Failure | Behaviour |
|---------|-----------|
| Network timeout | `toToolError` → `TIMEOUT` |
| API 4xx (4xx) | Mapped to typed codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `VALIDATION_ERROR` |
| API 5xx | Mapped to `UPSTREAM_UNAVAILABLE` |
| API 501 | Mapped to `NOT_IMPLEMENTED` |
| Agent run not finished in 10s | Tool returns `stillRunning: true` + warning; caller re-calls |
| Local rate limit | Tool returns `RATE_LIMITED` with `resetAt` |
| Unknown tool | Registry returns `NOT_FOUND` |
| Invalid args | Registry returns `VALIDATION_ERROR` with Zod issues |

## 10. Operational notes

- **Stateless**: any number of MCP server processes can run in
  parallel. There is no shared state beyond the local rate-limit
  buckets.
- **Single API call per tool**: tools that fan out (e.g. validate +
  export) make exactly two sequential calls. The cost is bounded.
- **Claude Desktop launch**: see
  [`docs/runbooks/mcp-setup.md`](../runbooks/mcp-setup.md).

## 11. What's deferred (TODO)

These tools are wired to a workflow but the workflow itself may
need an API-side implementation:

- `hukukos_classify_issue` / `hukukos_extract_facts` /
  `hukukos_generate_missing_questions` rely on the agent engine's
  `classify` / `extract_facts` / `missing_questions` workflows.
  If a workflow is not registered, the API returns 404 and the
  tool surfaces `NOT_FOUND` with a clear warning.
- `hukukos_validate_draft` and `hukukos_generate_evidence_checklist`
  have the same constraint.

When the underlying workflow is missing, the tool's `warnings`
array contains `"workflow 'X' is not registered on the API"` so
the host can degrade gracefully.
