# HukukOS — Database Architecture

> Status: **v0.1.0 — initial database package.** This document
> describes the production shape. Some features (pgvector embeddings,
> real provider credentials) are stubbed at the storage layer; the
> shape is final.

## 1. Goals

1. **Multi-tenant from day one.** Every domain row that has a tenant
   scope carries `organization_id`. Personal (non-organization)
   usage is supported by allowing it to be `NULL`, but the column
   is reserved.
2. **Source-grounded audit.** Every user-visible mutation is
   expected to write a row to `audit_logs` in the same logical
   operation. The table is append-only.
3. **Append-only by default.** Events, retrieval runs, agent runs,
   document versions, and audit logs are never updated or deleted
   in place at the application layer. Status transitions are
   written as new events.
4. **No plain-text secrets.** Provider credentials are stored as
   AES-256-GCM ciphertext with a separate nonce and auth tag.
   Placeholder credentials are flagged so dev/CI secrets are
   obvious in logs.
5. **Draft-only by default.** Generated documents are created
   with `status = 'draft'`. Finalization is a separate, explicit
   step a lawyer performs after review.

## 2. Schema overview

The schema is defined in `packages/database/src/schema/` and
re-exported from `src/schema.ts`. It is split by domain:

| File | Tables |
|---|---|
| `enums.ts` | (enums only) `jurisdiction`, `legal_domain`, `workflow_type`, `workflow_state`, `document_status`, `document_type`, `source_type`, `retrieval_status`, `agent_run_status`, `agent_step_kind`, `org_role`, `user_role`, `provider` |
| `users.ts` | `users`, `refresh_tokens`, `mcp_tokens`, `provider_credentials`, `audit_logs` |
| `organizations.ts` | `organizations`, `organization_members` |
| `legal_matters.ts` | `legal_matters`, `legal_matter_events`, `legal_facts`, `legal_evidence` |
| `legal_sources.ts` | `legal_sources`, `legal_source_documents`, `legal_source_chunks`, `legal_precedents` |
| `documents.ts` | `generated_documents`, `document_versions` |
| `agent.ts` | `retrieval_runs`, `retrieval_results`, `agent_runs`, `agent_steps` |

The full set of 21 application tables (plus the internal
`_drizzle_migrations` table that the runner maintains) covers:

- Identity (`users`, `refresh_tokens`, `mcp_tokens`)
- Tenancy (`organizations`, `organization_members`)
- The matter aggregate (`legal_matters`, `legal_matter_events`,
  `legal_facts`, `legal_evidence`)
- Source catalog (`legal_sources`, `legal_source_documents`,
  `legal_source_chunks`, `legal_precedents`)
- Generated artifacts (`generated_documents`, `document_versions`)
- Agent telemetry (`retrieval_runs`, `retrieval_results`,
  `agent_runs`, `agent_steps`)
- Security & ops (`provider_credentials`, `audit_logs`)

## 3. Multi-tenant strategy

Every domain table that has a tenant scope carries
`organization_id` and is queried with a `WHERE organization_id = $1`
filter at the application layer. Personal (single-user) usage is
allowed by making the column nullable; the application decides per
endpoint whether `organization_id` is required.

`organization_members.role` is one of `owner`, `admin`, `lawyer`,
`paralegal`, `member`. RBAC enforcement is the auth layer's
responsibility; the database stores the role.

## 4. Encrypted provider credentials

`provider_credentials` holds:

- `secret_ciphertext` — AES-256-GCM ciphertext, base64
- `secret_nonce` — IV/nonce, base64
- `secret_auth_tag` — GCM auth tag, base64
- `is_placeholder` — true for synthetic dev/CI credentials so
  log leaks are obvious

**Invariant:** the application layer MUST encrypt before write and
MUST NOT log or echo the secret in any form. The
`@hukukos/auth` (or a dedicated `crypto`) package owns the
key-derivation and encryption logic. The key is loaded from
`PROVIDER_CREDENTIALS_KEY` (a 32-byte base64 string) in the
environment. Rotate by re-encrypting in place.

A partial unique index on `(provider, organization_id, label) WHERE
revoked_at IS NULL` ensures only one active credential exists per
key combination.

## 5. Migrations

- Migrations live in `packages/database/drizzle/`.
- `drizzle-kit generate` produces new SQL files. The
  `drizzle.config.ts` is configured to read from
  `src/schema-drizzle.ts` (uses `.ts` extensions) because the
  drizzle-kit CJS loader cannot follow ESM `.js` extensions. The
  runtime schema is `src/schema.ts` (uses `.js`).
- `pnpm --filter @hukukos/database generate` — generate a new
  migration after schema changes.
- `pnpm --filter @hukukos/database migrate` — apply migrations
  using drizzle-kit (CLI).
- `runMigrations(pool)` from `@hukukos/database` — programmatic
  runner. The seed script and the test harness use this.

The runner is idempotent: it tracks applied tags in a
`_drizzle_migrations` table.

## 6. Vector embeddings

`legal_source_chunks.embedding` is stored as `text` today — a
JSON-encoded array of floats. When pgvector is installed in the
target environment, a follow-up migration alters the column to
`vector(1536)` (or whichever dimension the embedding model
produces). The application layer reads and writes the same JSON
array shape, so no application code changes when the column type
is promoted.

Indexes (`ivfflat` or `hnsw`) on the column will be added in the
same follow-up migration.

## 7. Repository layer

`packages/database/src/repositories/` exposes thin, transactional
wrappers around Drizzle queries. Every function that can fail for
an expected reason returns `Result<T, HukukOSError>` from
`@hukukos/core`. Unexpected errors are wrapped and returned as
`err(...)` so callers never need `try`/`catch` for domain
failures.

Entry points:

- `createLegalMatter`, `getLegalMatter`, `updateLegalMatterDsl`,
  `appendMatterEvent` — matter aggregate
- `createGeneratedDocument`, `getGeneratedDocument`,
  `listDocumentVersions`, `appendDocumentVersion` — document
  aggregate
- `listLegalSources`, `createLegalSource`,
  `createLegalSourceDocument`, `listSourceDocuments`,
  `listSourceChunks`, `createSourceChunk`, `createPrecedent` —
  source catalog
- `createRetrievalRun`, `finalizeRetrievalRun`,
  `appendRetrievalResult`, `listRetrievalResults`,
  `createAgentRun`, `appendAgentStep`, `finalizeAgentRun`,
  `listAgentSteps`, `listMatterAgentRuns` — agent telemetry
- `recordAudit`, `listAudit` — audit log

The barrel `import { ... } from '@hukukos/database/repositories'`
re-exports every function.

## 8. Seed

`pnpm --filter @hukukos/database seed` runs `scripts/seed.ts`.
It:

1. Applies pending migrations.
2. Truncates every public table.
3. Inserts a demo user (`demo@hukukos.local`), a demo
   organization (`demo-hukuk`), and a demo legal matter with a
   fully populated `structured_dsl_json` matching
   `@hukukos/legal-dsl`.
4. Inserts two legal sources, one source document, one chunk, one
   precedent, and a sample generated document.
5. Records a `seed.bootstrap` audit entry.

The script is idempotent and **must never run in production.**

## 9. Tests

Integration tests live next to the source in
`packages/database/src/__tests__/`. They hit a real Postgres
database through the shared harness. Two env vars are honoured:

- `DATABASE_URL_TEST` — preferred. Use a dedicated test DB.
- `DATABASE_URL` — fallback. Use a dev DB.

`vitest.config.ts` populates one of them so the suite runs out of
the box. To run:

```bash
pnpm --filter @hukukos/database test
```

If neither env var is set the suites skip with a clear message,
keeping the test runner usable in environments without
infrastructure.

## 10. Local development

```bash
# 1. Start the database
docker compose up -d postgres

# 2. Generate the client (only after schema changes)
pnpm --filter @hukukos/database generate

# 3. Apply migrations and seed
pnpm --filter @hukukos/database migrate
pnpm --filter @hukukos/database seed

# 4. Run tests
pnpm --filter @hukukos/database test
```

## 11. What is NOT in this milestone

- pgvector is not enabled. Embeddings are stored as JSON-encoded
  text. Promoting to `vector(N)` is a follow-up migration.
- Real encryption is not implemented. The schema reserves
  `secret_ciphertext`, `secret_nonce`, `secret_auth_tag` for AES-GCM
  output, but no key-management code ships in this milestone.
- Auth and login flows are stubs. The schema is ready; the
  endpoints come next.
- Real legal source adapters are stubs. The schema and the
  repository functions for sources are real, but no mevzuat.gov.tr
  / Yargıtay / Danıştay / AYM client ships in this milestone.
- Backup/restore is not automated. Use `pg_dump` against
  `hukukos_postgres` to snapshot before destructive operations.
