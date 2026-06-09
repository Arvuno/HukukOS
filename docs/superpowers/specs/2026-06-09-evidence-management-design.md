# HukukOS Evidence Upload & Case-File Management — Design Spec

| Field | Value |
|---|---|
| Status | APPROVED — sections 1–6 |
| Date | 2026-06-09 |
| Owner | HukukOS engineering |
| Target branch | `main` |
| Implementation | 4 sliced PRs (PR1 → PR4) |
| Supersedes | — |

---

## 1. Decisions Locked

| # | Decision | Rationale |
|---|---|---|
| D1 | New top-level `packages/storage` package; storage is the only place that knows how to read/write bytes | Matches the existing "all external systems are accessed through adapters" rule in `docs/architecture/overview.md`. Reusable by worker and MCP server later. |
| D2 | DSL stays canonical; `legal_evidence` table is extended in place as a queryable projection, kept in sync via a service-layer helper | Matches the existing `legal_facts` / `legal_matter_events` pattern. DSL remains the source of truth; the table is what retrieval, search, and audit query. |
| D3 | Multipart upload goes through the Fastify API → `EvidenceService` → `StorageAdapter.put()`. No pre-signed URLs in v1 | Simplest, audit-friendly, works today. The adapter interface is shaped so a pre-signed mode is a future additive change. |
| D4 | Petition sections are DSL-only (no DB table); "attach evidence to a section" mutates `PetitionSection.refersToEvidenceIds[]` on the matter's `structured_dsl_json` | The section lives inside the DSL payload today; promoting it to its own table is a separate spec. |
| D5 | Each petition template declares a `requiredEvidenceTypes: EvidenceType[]`; the checklist generator diffs that against the matter's current evidence to produce `required` / `present` / `missing` | Lawyers can customize per workflow. Fact-derived coverage is a follow-up if requested. |
| D6 | Redaction is metadata-only in v1: a `redactionState: 'none' \| 'needs_review' \| 'redacted' \| 'safe_to_share'` enum + a `redactionNotes` text. The document generator renders unredacted items as `[DOSYA — İNCELENECEK]` placeholders. No pixel/PDF redaction in v1. | Pixel-level redaction needs a PDF/image library and is a meaningful follow-up. The placeholder pattern protects users from accidental disclosure. |
| D7 | One spec covers all 10 features; implementation is sliced into 4 PRs in dependency order | Keeps the design coherent; PRs are independently shippable. |
| D8 | The new `evidence:read` / `evidence:write` / `evidence:finalize` permissions are added to `packages/auth/src/rbac.ts` | Same RBAC model as documents. `evidence:finalize` gates lawyer-only transitions (`redacted`, `safe_to_share`, `strong`). |
| D9 | The new columns on `legal_evidence` are added with safe defaults; the migration is additive and idempotent | No data loss; no breaking change to the existing seed. |
| D10 | Files never get a public URL. Every download is `GET /v1/evidence/:id/download`, which audit-logs the access | Eliminates a whole class of PII-leakage incidents via shared URLs. |
| D11 | Malware scanning interface ships now with a `PassThroughScanner`; production ClamAV is a follow-up | The wiring is proven via a `FixtureScanner` in tests; the swap is a one-line container change. |
| D12 | S3/R2 adapter is a stub that throws `NotImplementedError` on every method | The interface is in place; wiring `@aws-sdk/client-s3` is a follow-up PR. |
| D13 | The `MalwareDetectedError` and `SizeLimitError` errors are added to `@hukukos/core` | The global error handler in `apps/api/src/middleware/error.ts` already maps `HukukOSError` subclasses to status codes. |
| D14 | Re-upload replaces the file (updates `file_size_bytes`, `sha256`, `malware_scan_status`). No versioning in v1 | Versioning is a future need; the storage key would gain a `v{N}` suffix and a new `supersededBy` field if required. |
| D15 | Evidence is always matter-scoped in v1. No cross-matter evidence | Simplifies the data model and audit; cross-matter evidence is a future phase. |

### Out of scope (deferred)

- Real ClamAV / VirusTotal integration (interface is in place; no impl).
- S3 / R2 SDK wiring (interface is in place; stub throws).
- Pre-signed URL upload mode (would be additive on the same interface).
- File versioning / supersession chain.
- Per-fact evidence quality scoring (would feed the agent engine; separate spec).
- Evidence OCR / text extraction (would feed retrieval; separate spec).
- Bulk upload via ZIP.
- Cross-matter evidence.
- Pixel-level PDF / image redaction.

---

## 2. Architecture overview

```
                        ┌─────────────────────────────────┐
                        │       apps/web (Next.js)        │
                        │  /isler/[id]/delil — new tab    │
                        │  UploadDropzone, EvidenceList,  │
                        │  EvidenceDetailPanel,           │
                        │  EvidenceChecklist              │
                        └────────────────┬────────────────┘
                                         │ multipart/form-data
                                         ▼
┌────────────────────────────────────────────────────────────────┐
│  apps/api (Fastify)                                            │
│  POST   /v1/matters/:id/evidence            — upload + create  │
│  GET    /v1/matters/:id/evidence            — list             │
│  GET    /v1/evidence/:id                    — detail           │
│  PATCH  /v1/evidence/:id                    — update metadata  │
│  DELETE /v1/evidence/:id                    — soft-delete      │
│  GET    /v1/evidence/:id/download           — stream bytes     │
│  POST   /v1/evidence/:id/link-fact          — link to fact     │
│  POST   /v1/evidence/:id/unlink-fact        — unlink           │
│  GET    /v1/evidence/:id/facts              — list linked      │
│  GET    /v1/matters/:id/evidence/checklist  — template gap     │
│  POST   /v1/matters/:id/evidence/checklist/recompute          │
│                                                                │
│  EvidenceService: auth → validate → scan → store → DSL+row    │
│  EvidenceChecklistService: required-vs-present view           │
│  MalwareScanner (default: PassThroughScanner)                 │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│  packages/storage                                              │
│  StorageAdapter interface:                                     │
│    put(bucket, key, stream, opts) → { size, sha256 }            │
│    get(bucket, key) → { stream, meta } | null                  │
│    head(bucket, key) → ObjectMetadata | null                   │
│    delete(bucket, key, opts) → void                            │
│  LocalDiskStorageAdapter — default, .hukukos-storage/ root     │
│  S3StorageAdapter (stub) — throws NotImplementedError          │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│  packages/database                                             │
│  legal_evidence (extended):                                    │
│    + evidence_type, occurred_at, received_at, status,           │
│      redaction_state, redaction_notes, sensitivity,            │
│      file_size_bytes, original_filename, storage_bucket,       │
│      malware_scan_status, malware_scan_at, soft_deleted_at     │
│  evidence_fact_links (new join table)                          │
│  evidence_checklist_status (new materialized summary)         │
└────────────────────────────────────────────────────────────────┘
```

**Packages touched:**

- `packages/storage` (new) — adapter interface, LocalDiskAdapter, S3Adapter stub, MalwareScanner interface + PassThroughScanner.
- `packages/database` (extend) — schema migration, new repositories (`evidence.ts`, `evidence-checklist.ts`).
- `packages/templates` (extend) — `requiredEvidenceTypes: EvidenceType[]` on the Template type.
- `packages/legal-dsl` (extend) — extend `Evidence` with `status`, `redactionState`, `sensitivity`, `receivedAt`, `malwareScanStatus`, `softDeleted`; add `EvidenceChecklistItem` type.
- `packages/auth` (extend) — `evidence:read`, `evidence:write`, `evidence:finalize` permissions.
- `packages/core` (extend) — `MalwareDetectedError`, `SizeLimitError`.
- `apps/api` (extend) — `routes/evidence.ts`, `services/evidence-service.ts`, `services/evidence-checklist.ts`, container wiring, OpenAPI, error mapping.
- `apps/web` (extend) — `app/(app)/isler/[matterId]/delil/` tab; components under `components/evidence/`; sidebar link; i18n strings.

---

## 3. `packages/storage`

### 3.1 File layout

```
packages/storage/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── src/
│   ├── index.ts                  # re-exports
│   ├── types.ts                  # StorageAdapter, PutOptions, PutResult, ObjectMetadata
│   ├── errors.ts                 # StorageError, StorageNotFoundError, SizeLimitError, InvalidKeyError, NotImplementedError
│   ├── config.ts                 # StorageConfig, zod schema
│   ├── local-disk-adapter.ts     # writes under .hukukos-storage/
│   ├── s3-adapter.ts             # stub — throws NotImplementedError
│   ├── malware-scanner.ts        # MalwareScanner interface + PassThroughScanner + FixtureScanner (test-only)
│   ├── path-safety.ts            # shared key validation (no path traversal)
│   └── __tests__/
│       ├── local-disk-adapter.test.ts
│       ├── s3-adapter.test.ts
│       ├── path-safety.test.ts
│       └── malware-scanner.test.ts
```

### 3.2 `StorageAdapter` interface

```ts
// packages/storage/src/types.ts
export interface PutOptions {
  mimeType: string;
  /** Max bytes; abort the stream if exceeded. */
  maxBytes: number;
  metadata?: Record<string, string>;
}

export interface PutResult {
  key: string;
  size: number;
  sha256: string;
}

export interface ObjectMetadata {
  key: string;
  size: number;
  sha256: string;
  mimeType: string | null;
  lastModified: Date;
}

export interface StorageAdapter {
  put(
    bucket: string,
    key: string,
    body: Readable,
    opts: PutOptions,
  ): Promise<PutResult>;

  get(
    bucket: string,
    key: string,
  ): Promise<{ stream: Readable; meta: ObjectMetadata } | null>;

  head(bucket: string, key: string): Promise<ObjectMetadata | null>;

  delete(
    bucket: string,
    key: string,
    opts?: { mustExist?: boolean },
  ): Promise<void>;
}
```

**Design points:**

- **Buckets are strings** (e.g. `hukukos-evidence-dev`). The adapter doesn't interpret them; it namespaces files. The API layer composes `bucket = env.STORAGE_BUCKET`.
- **Keys are caller-controlled** but the adapter runs `path-safety.ts` validation on every operation: `/^[a-zA-Z0-9._/-]+$/`, no `..`, no leading `/`. This is the single chokepoint for path-traversal hardening.
- **Streaming, not buffering.** `put` accepts a `Readable` and computes SHA-256 while streaming to disk; rejects with `SizeLimitError` if the byte count exceeds `maxBytes`. The same shape works for the S3 adapter (`@aws-sdk/lib-storage` `Upload`).
- **No public URLs.** The interface has no `getSignedUrl()`. Downloads go through the API and audit-logged.

### 3.3 `LocalDiskStorageAdapter`

- Config: `STORAGE_LOCAL_ROOT` (default `.hukukos-storage/`), `STORAGE_BUCKET` (default `hukukos-evidence-local`).
- Layout: `${STORAGE_LOCAL_ROOT}/${bucket}/${key}`. Keys are fan-out hashed (`matter/{matterId}/evidence/{evidenceId}/{filename}`) to keep directories small.
- Computes SHA-256 by piping through `crypto.createHash('sha256')` alongside the file write.
- `head()` does `fs.stat` and reads the sidecar `.meta.json` for `mimeType` (we write `{ mimeType, sha256, originalName, uploadedAt }` next to every object).
- `delete()` removes the file + sidecar; if neither exists and `mustExist: true`, throws `StorageNotFoundError`.
- All operations are async — no `fs.readFileSync`, no `existsSync`. The adapter never blocks the event loop.

### 3.4 `S3StorageAdapter` (stub)

- `class S3StorageAdapter implements StorageAdapter` with the same constructor signature as the local one.
- `put`, `get`, `head`, `delete` all throw `NotImplementedError` ("wire `@aws-sdk/client-s3` + `@aws-sdk/lib-storage` in a follow-up").
- One test asserts each method throws and that the class is `instanceof StorageAdapter` (compile-time check).
- The file imports `@aws-sdk/client-s3` lazily inside the constructor with a clear error so a follow-up PR can drop in the SDK without changing the public shape.

### 3.5 `MalwareScanner`

```ts
// packages/storage/src/malware-scanner.ts
export type ScanStatus = 'pending' | 'clean' | 'infected' | 'error';

export interface ScanResult {
  status: ScanStatus;
  engineId?: string;
  reason?: string;
  scannedAt: Date;
}

export interface MalwareScanner {
  scan(
    stream: Readable,
    opts: { mimeType: string; filename: string },
  ): Promise<ScanResult>;
}

export class PassThroughScanner implements MalwareScanner {
  async scan(): Promise<ScanResult> {
    return { status: 'clean', scannedAt: new Date() };
  }
}

/** Test-only: returns a configurable result. */
export class FixtureScanner implements MalwareScanner {
  constructor(private readonly result: ScanResult) {}
  async scan(): Promise<ScanResult> {
    return { ...this.result, scannedAt: new Date() };
  }
}
```

### 3.6 Errors

```ts
// packages/storage/src/errors.ts
export class StorageError extends Error { code = 'STORAGE_ERROR'; }
export class StorageNotFoundError extends StorageError { code = 'STORAGE_NOT_FOUND'; }
export class SizeLimitError extends StorageError {
  code = 'STORAGE_SIZE_LIMIT';
  details: { limit: number; actual: number };
}
export class InvalidKeyError extends StorageError { code = 'STORAGE_INVALID_KEY'; }
export class NotImplementedError extends StorageError { code = 'STORAGE_NOT_IMPLEMENTED'; }
```

`StorageError` and its subclasses extend `HukukOSError` from `@hukukos/core` so the global error handler in `apps/api/src/middleware/error.ts` shapes them correctly.

### 3.7 `path-safety.ts`

```ts
// packages/storage/src/path-safety.ts
export function assertSafeKey(key: string): void {
  if (key.length === 0) throw new InvalidKeyError('key is empty');
  if (key.length > 1024) throw new InvalidKeyError('key too long');
  if (key.startsWith('/')) throw new InvalidKeyError('key must not start with /');
  if (key.includes('..')) throw new InvalidKeyError('key must not contain ..');
  if (!/^[a-zA-Z0-9._/-]+$/.test(key)) throw new InvalidKeyError('key has invalid characters');
}
```

### 3.8 Config

```ts
// packages/storage/src/config.ts
export const StorageConfigSchema = z.object({
  STORAGE_BACKEND: z.enum(['local', 's3']).default('local'),
  STORAGE_BUCKET: z.string().min(1).default('hukukos-evidence-local'),
  STORAGE_LOCAL_ROOT: z.string().default('.hukukos-storage'),
  STORAGE_MAX_BYTES: z.coerce.number().int().positive().default(50 * 1024 * 1024), // 50 MB
  STORAGE_ALLOWED_MIME: z.string().default([
    'image/png', 'image/jpeg', 'image/webp', 'image/heic',
    'application/pdf',
    'text/plain', 'text/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'message/rfc822',
  ].join(',')),
  MALWARE_SCANNER: z.enum(['passthrough', 'clamav']).default('passthrough'),
});
```

`STORAGE_MAX_BYTES` (50 MB) is the v1 default — large enough for scanned PDFs and high-res screenshots, small enough that uploads complete in a single request budget.

---

## 4. Database schema

### 4.1 Migration: `20260609_evidence_management.sql`

```sql
-- 1. New columns on legal_evidence (additive; safe defaults)
ALTER TABLE legal_evidence
  ADD COLUMN evidence_type        varchar(64)  NOT NULL DEFAULT 'other',
  ADD COLUMN occurred_at          timestamptz,
  ADD COLUMN received_at          timestamptz  NOT NULL DEFAULT now(),
  ADD COLUMN status               varchar(16)  NOT NULL DEFAULT 'received',
  ADD COLUMN redaction_state      varchar(32)  NOT NULL DEFAULT 'none',
  ADD COLUMN redaction_notes      text,
  ADD COLUMN sensitivity          varchar(32)  NOT NULL DEFAULT 'normal',
  ADD COLUMN file_size_bytes      bigint       NOT NULL DEFAULT 0,
  ADD COLUMN original_filename    text,
  ADD COLUMN storage_bucket       text         NOT NULL DEFAULT 'hukukos-evidence-local',
  ADD COLUMN malware_scan_status  varchar(16)  NOT NULL DEFAULT 'pending',
  ADD COLUMN malware_scan_at      timestamptz,
  ADD COLUMN soft_deleted_at      timestamptz,
  ADD COLUMN updated_at           timestamptz  NOT NULL DEFAULT now();

-- 2. CHECK constraints for the new enums
ALTER TABLE legal_evidence
  ADD CONSTRAINT legal_evidence_status_chk
    CHECK (status IN ('missing', 'received', 'weak', 'strong')),
  ADD CONSTRAINT legal_evidence_redaction_state_chk
    CHECK (redaction_state IN ('none', 'needs_review', 'redacted', 'safe_to_share')),
  ADD CONSTRAINT legal_evidence_sensitivity_chk
    CHECK (sensitivity IN ('normal', 'pii', 'financial', 'health')),
  ADD CONSTRAINT legal_evidence_malware_status_chk
    CHECK (malware_scan_status IN ('pending', 'clean', 'infected', 'error'));

-- 3. Indexes
CREATE INDEX legal_evidence_matter_status_idx
  ON legal_evidence (matter_id, status) WHERE soft_deleted_at IS NULL;
CREATE INDEX legal_evidence_matter_type_idx
  ON legal_evidence (matter_id, evidence_type) WHERE soft_deleted_at IS NULL;
CREATE INDEX legal_evidence_matter_received_idx
  ON legal_evidence (matter_id, received_at DESC) WHERE soft_deleted_at IS NULL;
CREATE INDEX legal_evidence_occurred_idx
  ON legal_evidence (matter_id, occurred_at) WHERE occurred_at IS NOT NULL;
```

The CHECK constraints are added with `NOT VALID` first in a hand-edited migration (separate from drizzle-kit's auto-generated file), then `VALIDATE CONSTRAINT` in a follow-up statement — this way the migration doesn't require a long table lock.

### 4.2 New table: `evidence_fact_links`

```sql
CREATE TABLE evidence_fact_links (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  evidence_id uuid NOT NULL REFERENCES legal_evidence(id) ON DELETE CASCADE,
  fact_id     uuid NOT NULL REFERENCES legal_facts(id)   ON DELETE CASCADE,
  matter_id   uuid NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (evidence_id, fact_id)
);

CREATE INDEX evidence_fact_links_matter_idx ON evidence_fact_links (matter_id);
CREATE INDEX evidence_fact_links_fact_idx   ON evidence_fact_links (fact_id);
```

A join table is required because one evidence row can support many facts and vice versa. The DSL `Evidence.supportsFactIds[]` is the canonical array; the join table is the queryable projection.

### 4.3 New table: `evidence_checklist_status`

```sql
CREATE TABLE evidence_checklist_status (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id           uuid NOT NULL REFERENCES legal_matters(id) ON DELETE CASCADE,
  template_id         varchar(128) NOT NULL,
  evidence_type       varchar(64)  NOT NULL,
  present             boolean      NOT NULL DEFAULT false,
  last_recomputed_at  timestamptz  NOT NULL DEFAULT now(),
  UNIQUE (matter_id, template_id, evidence_type)
);

CREATE INDEX evidence_checklist_matter_template_idx
  ON evidence_checklist_status (matter_id, template_id);
```

This is a **materialized summary** — the checklist endpoint recomputes on demand (cheap; ≤ 20 types per template) and stores the result for fast repeat reads. Recomputation triggers:
- evidence uploaded / status-changed / soft-deleted
- the matter's template changed
- the user explicitly clicks "Yenile"

### 4.4 Notes on column choices

- `status` lives in the **table** (not the DSL) because it's a frequently-queried filter and it changes independently of the DSL payload.
- `redaction_state` likewise — queried for "show me all evidence that needs review before sharing."
- `evidence_type` is in the table because timeline and list queries filter by it. The DSL `Evidence.type` remains the source of truth; `syncEvidenceRowFromDsl` keeps the table row in lockstep.
- `soft_deleted_at` — `DELETE /v1/evidence/:id` sets this; no actual `DELETE FROM legal_evidence`. Audit trail preserved.
- All indexes are **partial on `soft_deleted_at IS NULL`** so soft-deleted rows don't bloat hot paths.

### 4.5 Repository functions

`packages/database/src/repositories/evidence.ts`:

- `createEvidence(db, input)` → `{ id }`
- `getEvidenceById(db, id)` → row | NotFound
- `listEvidenceForMatter(db, matterId, q: { type?, status?, cursor?, limit? })` → `Page<LegalEvidence>`
- `updateEvidenceMetadata(db, id, patch)` → updated row
- `softDeleteEvidence(db, id, actorUserId)` → updated row
- `linkEvidenceToFact(db, evidenceId, factId, actorUserId)` → void
- `unlinkEvidenceFromFact(db, evidenceId, factId)` → void
- `listFactsForEvidence(db, evidenceId)` → `LegalFact[]`
- `listEvidenceForFact(db, factId)` → `LegalEvidence[]`
- `syncEvidenceRowFromDsl(db, matterId, evidenceDslId)` → diff & upsert

`packages/database/src/repositories/evidence-checklist.ts`:

- `recomputeChecklistForMatter(db, matterId, templateId, requiredTypes)` → `ChecklistView`
- `getChecklistForMatter(db, matterId, templateId)` → `ChecklistView` (cached)
- `markChecklistStale(db, matterId, templateId)` → void (called on evidence mutations)

All return `Result<T, HukukOSError>`. The existing `matters.ts` `getMatterEvidence` and `countMatterEvidence` stay as thin wrappers around the new repos.

### 4.6 Down migration

`20260609_evidence_management_down.sql` (kept for completeness; never run in production without explicit operator approval):

```sql
DROP TABLE evidence_checklist_status;
DROP TABLE evidence_fact_links;
ALTER TABLE legal_evidence
  DROP COLUMN evidence_type, DROP COLUMN occurred_at, DROP COLUMN received_at,
  DROP COLUMN status, DROP COLUMN redaction_state, DROP COLUMN redaction_notes,
  DROP COLUMN sensitivity, DROP COLUMN file_size_bytes, DROP COLUMN original_filename,
  DROP COLUMN storage_bucket, DROP COLUMN malware_scan_status, DROP COLUMN malware_scan_at,
  DROP COLUMN soft_deleted_at, DROP COLUMN updated_at;
```

---

## 5. DSL changes

### 5.1 Extend `Evidence`

`packages/legal-dsl/src/evidence.ts`:

```ts
export const EvidenceStatusSchema = z.enum(['missing', 'received', 'weak', 'strong']);
export const RedactionStateSchema = z.enum(['none', 'needs_review', 'redacted', 'safe_to_share']);
export const SensitivitySchema = z.enum(['normal', 'pii', 'financial', 'health']);
export const MalwareScanStatusSchema = z.enum(['pending', 'clean', 'infected', 'error']);

export const EvidenceSchema = z.object({
  // ... existing fields (id, type, label, description, storage, supportsFactIds, source, agentConfidence, tags, metadata, releaseConsent, customTypeCode) ...
  status: EvidenceStatusSchema.default('received'),
  redactionState: RedactionStateSchema.default('none'),
  redactionNotes: z.string().max(5_000).optional(),
  sensitivity: SensitivitySchema.default('normal'),
  occurredAt: ISODateTimeSchema.optional(),      // already exists
  receivedAt: ISODateTimeSchema.optional(),      // new
  fileSizeBytes: z.number().int().nonnegative().optional(),
  originalFilename: z.string().max(512).optional(),
  storageBucket: z.string().optional(),
  malwareScanStatus: MalwareScanStatusSchema.default('pending'),
  softDeleted: z.boolean().default(false),
});
```

The 20-value `KNOWN_EVIDENCE_TYPES` list stays as-is. The user-requested 10 types are a subset; we use the existing full list to keep consistency with `legal-dsl`.

### 5.2 New type: `EvidenceChecklistItem`

```ts
// packages/legal-dsl/src/evidence.ts
export const EvidenceChecklistItemSchema = z.object({
  templateId: z.string().min(1),
  evidenceType: EvidenceTypeSchema,
  required: z.boolean().default(true),
  hint: z.string().max(500).optional(),
});
export type EvidenceChecklistItem = z.infer<typeof EvidenceChecklistItemSchema>;

export const EvidenceChecklistViewSchema = z.object({
  matterId: z.string().uuid(),
  templateId: z.string(),
  templateTitle: z.string(),
  requiredTypes: z.array(z.object({
    evidenceType: EvidenceTypeSchema,
    present: z.boolean(),
    evidenceIds: z.array(z.string().uuid()),
    missingHint: z.string().optional(),
  })),
  coveragePct: z.number().min(0).max(100),
  lastRecomputedAt: ISODateTimeSchema,
  isStale: z.boolean(),
});
```

### 5.3 DSL ↔ table sync

A small private helper, `syncEvidenceRowFromDsl`, reads the DSL entry, diffs against the current table row, and issues the minimum update statement. It's called from `EvidenceService.upload`, `.update`, `.softDelete`, `.linkFact`, `.unlinkFact`, always inside the same transaction as the DSL update.

```ts
// apps/api/src/services/evidence-service.ts (sketch)
private async syncEvidenceRow(
  tx: Database,
  matterId: string,
  evidenceDslId: string,
): Promise<Result<void, HukukOSError>> {
  const matter = await getLegalMatter(tx, matterId);
  if (!matter.ok) return matter;
  const entry = (matter.value.structuredDslJson as LegalMatterDsl)
    .evidence?.find((e) => e.id === evidenceDslId);
  if (!entry) {
    return err(new NotFoundError('Evidence (dsl)', evidenceDslId));
  }
  return upsertEvidenceRowFromDsl(tx, { matterId, entry });
}
```

---

## 6. Templates change

`packages/templates/src/types.ts` — add to `Template`:

```ts
import { EvidenceTypeSchema } from '@hukukos/legal-dsl';

export const TemplateSchema = z.object({
  // ... existing fields ...
  requiredEvidenceTypes: z.array(EvidenceTypeSchema).default([]),
});
```

For existing built-in templates (in `packages/templates/src/registry/built-in/`), the field defaults to `[]` so they don't break. Sensible per-template defaults are added in a follow-up micro-PR:

| Template | `requiredEvidenceTypes` (proposed) |
|---|---|
| `tr-consumer-complaint` | `['invoice', 'contract', 'email']` |
| `tr-labor-complaint` | `['contract', 'email', 'bank_record']` |
| `tr-lease-dispute` | `['contract', 'email', 'bank_record']` |
| `tr-cease-and-desist` | `['email']` |
| `tr-administrative-objection` | `['official_response', 'email']` |
| `tr-trade-ministry-complaint` | `['invoice', 'contract', 'email']` |
| `tr-prosecutor-complaint-draft` | `['email', 'identity_document']` |
| `tr-generic-petition` | `[]` |

The exact mapping is decided in the implementation phase; the field is what matters here.

### 6.1 New helpers in `packages/templates/src/`

```ts
// packages/templates/src/checklist.ts
export function getRequiredEvidenceTypes(template: Template): readonly EvidenceType[] { ... }
export function hasRequiredEvidenceTypes(template: Template): boolean { ... }
```

---

## 7. RBAC additions

`packages/auth/src/rbac.ts` — add three permissions:

```ts
export type Permission =
  | 'cases:read' | 'cases:write'
  | 'documents:read' | 'documents:write' | 'documents:finalize'
  | 'precedents:write'
  | 'sources:read' | 'sources:write'
  | 'admin:users'
  | 'evidence:read'        // NEW
  | 'evidence:write'       // NEW
  | 'evidence:finalize';   // NEW — redaction finalize, status -> strong
```

Role mapping:

| Role | New permissions |
|---|---|
| `user` | `evidence:read`, `evidence:write` |
| `lawyer` | `evidence:read`, `evidence:write`, `evidence:finalize` |
| `agent` | `evidence:read` (read-only for retrieval context) |
| `admin` | all three |

`evidence:finalize` gates the transitions to `redacted`, `safe_to_share`, and `strong` status — these are lawyer-only states that affect what gets sent to a court.

---

## 8. API surface

### 8.1 Routes

| Method | Path | Permission | Audit action |
|---|---|---|---|
| `POST` | `/v1/matters/:id/evidence` | `evidence:write` | `evidence.upload` |
| `GET`  | `/v1/matters/:id/evidence` | `evidence:read` | — |
| `GET`  | `/v1/evidence/:id` | `evidence:read` | — |
| `PATCH`| `/v1/evidence/:id` | `evidence:write` | `evidence.update` |
| `DELETE`| `/v1/evidence/:id` | `evidence:write` | `evidence.soft_delete` |
| `GET`  | `/v1/evidence/:id/download` | `evidence:read` | `evidence.download` |
| `POST` | `/v1/evidence/:id/link-fact` | `evidence:write` | `evidence.link_fact` |
| `POST` | `/v1/evidence/:id/unlink-fact` | `evidence:write` | `evidence.unlink_fact` |
| `GET`  | `/v1/evidence/:id/facts` | `evidence:read` | — |
| `GET`  | `/v1/matters/:id/evidence/checklist` | `evidence:read` | — |
| `POST` | `/v1/matters/:id/evidence/checklist/recompute` | `evidence:write` | `evidence.checklist_recompute` |

All routes wire `requirePermission(...)` per the table. The download route also audits because read access to PII is a security event.

### 8.2 Upload route — `POST /v1/matters/:id/evidence`

Accepts `multipart/form-data`:

```
file:           <binary>            (required)
evidenceType:   <EvidenceType>      (required)
label:          <string, 1-200>     (required)
description:    <string, 0-5000>    (optional)
occurredAt:     <ISO datetime>      (optional, defaults to upload time)
status:         <missing|received|weak|strong>            (default received)
sensitivity:    <normal|pii|financial|health>             (default normal)
redactionState: <none|needs_review|redacted|safe_to_share> (default none; redacted/safe_to_share require evidence:finalize)
redactionNotes: <string, 0-5000>    (optional)
factIds:        <JSON array of dslIds> (optional)
sectionDslIds:  <JSON array of dslIds> (optional)
```

Validation order in `EvidenceService.upload`:

1. **Auth** — `evidence:write` (middleware).
2. **Ownership** — load matter, ensure caller owns it or is in the same org.
3. **Size** — check `Content-Length` header. If absent or larger than `STORAGE_MAX_BYTES`, reject with `SizeLimitError` (→ 413).
4. **Mime type** — must be in `STORAGE_ALLOWED_MIME`. Otherwise `ValidationError` (400).
5. **Filename** — strip path components, cap at 512 chars, reject empty.
6. **Evidence type** — must be one of the 20 DSL types.
7. **Optional fields** — zod-validated.
8. **Redaction-state permission gate** — if `redactionState` is `'redacted'` or `'safe_to_share'`, the caller MUST have `evidence:finalize`; otherwise reject with 403. `'needs_review'` is allowed for any `evidence:write` caller.
9. **Persist bytes** — stream to a `tmp/` path inside the storage root, compute SHA-256, run `MalwareScanner.scan`. **If scan returns `infected`, the tmp file is deleted and the request is rejected with `MalwareDetectedError` (→ 422).**
10. **Write row** — `createEvidence` (transaction) inserts the `legal_evidence` row, writes the `evidence.added` event to `legal_matter_events`, and updates the matter's `structured_dsl_json.evidence` array.
11. **Audit** — `evidence.upload` with the new id.
12. **Response** — 201 with the new evidence row (same shape as `GET /v1/evidence/:id`).

The temporary-then-move pattern is what protects us from a malware-positive file ending up in the final storage location.

### 8.3 `EvidenceService`

```ts
// apps/api/src/services/evidence-service.ts
export interface EvidenceServiceDeps {
  db: Database;
  storage: StorageAdapter;
  scanner: MalwareScanner;
  log: Logger;
  bucket: string;
  maxBytes: number;
  allowedMime: ReadonlySet<string>;
}

export interface UploadEvidenceInput {
  matterId: string;
  file: Readable;
  originalFilename: string;
  mimeType: string;
  size: number;
  evidenceType: EvidenceType;
  label: string;
  description?: string;
  occurredAt?: Date;
  status?: EvidenceStatus;
  sensitivity?: Sensitivity;
  redactionState?: RedactionState;
  redactionNotes?: string;
  factIds?: string[];
  sectionDslIds?: string[];
  actorUserId: string;
  actorOrgId: string | null;
}

export type UploadEvidenceResult = Result<LegalEvidence, HukukOSError>;

export class EvidenceService {
  constructor(private readonly deps: EvidenceServiceDeps) {}
  async upload(input: UploadEvidenceInput): Promise<UploadEvidenceResult>;
  async list(matterId: string, q: ListQuery): Promise<Result<Page<LegalEvidence>, HukukOSError>>;
  async get(id: string): Promise<Result<LegalEvidence, HukukOSError>>;
  async update(id: string, patch: EvidencePatch, actor): Promise<Result<LegalEvidence, HukukOSError>>;
  async softDelete(id: string, actor): Promise<Result<void, HukukOSError>>;
  async getDownloadStream(id: string, actor): Promise<Result<{ stream: Readable; filename: string; mimeType: string }, HukukOSError>>;
  async linkFact(evidenceId: string, factId: string, actor): Promise<Result<void, HukukOSError>>;
  async unlinkFact(evidenceId: string, factId: string, actor): Promise<Result<void, HukukOSError>>;
  async listFacts(evidenceId: string): Promise<Result<LegalFact[], HukukOSError>>;
}
```

Every public method returns `Result<...>`; unexpected errors are caught and wrapped. Routes never `try/catch` domain failures.

### 8.4 `EvidenceChecklistService`

```ts
// apps/api/src/services/evidence-checklist.ts
import type { EvidenceChecklistView } from '@hukukos/legal-dsl';
// Re-use the DSL `EvidenceChecklistView` as the API contract — single source of truth.

export class EvidenceChecklistService {
  async getOrCompute(matterId: string, templateId: string): Promise<Result<EvidenceChecklistView, HukukOSError>>;
  async recompute(matterId: string, templateId: string): Promise<Result<EvidenceChecklistView, HukukOSError>>;
}
```

`present` is computed by joining `legal_evidence` (filtered by `soft_deleted_at IS NULL`) and the template's `requiredEvidenceTypes`. Stale detection compares `MAX(received_at)` to `last_recomputed_at`. The materialized `evidence_checklist_status` table is read on `getOrCompute` when fresh, recomputed otherwise.

### 8.5 Container wiring

`apps/api/src/container.ts` grows:

```ts
import { LocalDiskStorageAdapter, S3StorageAdapter, PassThroughScanner } from '@hukukos/storage';

const storage: StorageAdapter = (() => {
  switch (env.STORAGE_BACKEND) {
    case 's3':   return new S3StorageAdapter({ bucket: env.STORAGE_BUCKET });
    case 'local':
    default:     return new LocalDiskStorageAdapter({
                    root: env.STORAGE_LOCAL_ROOT,
                    bucket: env.STORAGE_BUCKET,
                  });
  }
})();

const scanner: MalwareScanner =
  env.MALWARE_SCANNER === 'clamav'
    ? /* TODO: wire ClamAV via node-clam in a follow-up */
    new PassThroughScanner();

const evidenceService = new EvidenceService({
  db: c.db, storage, scanner, log: c.log,
  bucket: env.STORAGE_BUCKET,
  maxBytes: env.STORAGE_MAX_BYTES,
  allowedMime: new Set(env.STORAGE_ALLOWED_MIME.split(',')),
});

const evidenceChecklistService = new EvidenceChecklistService({
  db: c.db, templates: c.templates, evidence: evidenceService, log: c.log,
});
```

The `AppContainer` interface gets `evidence: EvidenceService | null` and `evidenceChecklist: EvidenceChecklistService | null` (null when storage can't init — same pattern as `db`).

### 8.6 Error mapping

`apps/api/src/middleware/error.ts` already maps `HukukOSError` subclasses to status codes. We add:

- `SizeLimitError` → **413** Payload Too Large
- `MalwareDetectedError` → **422** Unprocessable Entity
- `StorageNotFoundError` → **404**
- `NotImplementedError` (S3 stub) → **501** Not Implemented

New errors in `packages/core/src/errors.ts`:

```ts
export class MalwareDetectedError extends HukukOSError {
  readonly code = 'MALWARE_DETECTED';
  constructor(filename: string, reason: string) {
    super(`File "${filename}" failed malware scan: ${reason}`, 422, { filename, reason });
  }
}
```

(`SizeLimitError` lives in `@hukukos/storage`; the error handler in `apps/api` imports it from there.)

### 8.7 OpenAPI

`apps/api/src/openapi/spec.ts` registers all 11 routes with:
- `tags: ['evidence']`
- `requestBody` for the multipart upload (binary `file` + form fields)
- Response schemas for `Evidence`, `EvidenceList`, `EvidenceChecklistView`, and the error envelope

---

## 9. Web UI

### 9.1 New tab: `/isler/[matterId]/delil/`

```
apps/web/src/app/(app)/isler/[matterId]/delil/
├── page.tsx                      # main tab; renders EvidenceTab
├── loading.tsx                   # skeleton
├── error.tsx                     # error boundary
└── checklist/
    └── page.tsx                  # full-page checklist view

apps/web/src/components/evidence/
├── index.ts
├── evidence-tab.tsx
├── upload-dropzone.tsx
├── evidence-list.tsx
├── evidence-list-row.tsx
├── evidence-detail-panel.tsx
├── evidence-type-badge.tsx
├── evidence-status-select.tsx
├── redaction-banner.tsx
├── classification-form.tsx
├── evidence-timeline.tsx
├── fact-link-editor.tsx
├── section-link-editor.tsx
├── evidence-checklist-card.tsx
├── evidence-checklist-page.tsx
└── states/
    ├── upload-error.tsx
    ├── upload-progress.tsx
    └── empty-evidence.tsx
```

### 9.2 Page wireframe

```
+--------------------------------------------------------------+
|  Breadcrumb:  Pano › İşler › [Matter Title] › Delil         |
+--------------------------------------------------------------+
|  Header row:                                                 |
|    [Deliller (12)]  [Yüklendi: 4 / Eksik: 2]    [+ Yükle]  |
|                                                              |
|  [Checklist card — collapsible]                              |
|    Şablon: Tüketici Şikayeti                                 |
|    ████████░░  80% — fatura, sözleşme tamam; yazışma eksik   |
|    [Tümünü gör →]                                            |
+--------------------------------------------------------------+
|  [Liste | Zaman Çizelgesi]  Filters: [Tür ▾] [Durum ▾] ...   |
+--------------------------------------------------------------+
|  List:                                                       |
|  ☐  Başlık                    Tür    Durum    Tarih          |
|  ☐  Fatura 2026-03-12         📄    🟢 alındı  03.12         |
|  ☐  WhatsApp yazışma          💬    🟡 zayıf   03.15         |
|  ☐  Sözleşme v1               📄    🟢 güçlü   03.20         |
|  ☐  [⚠ Sansür gerekli]        📧    🟡 alındı  04.02         |
+--------------------------------------------------------------+
|  Pagination: ‹ 1 2 3 ›                                       |
+--------------------------------------------------------------+
```

Click a row → right-side slide-over (full-page on mobile) shows `EvidenceDetailPanel`.

### 9.3 `EvidenceDetailPanel`

```
+----------------------------------+
|  [×]                              |
|  Fatura 2026-03-12                |
|  📄 Fatura · 124 KB · 03.12.2026  |
+----------------------------------+
|  [⚠ Sansür gerekli]               |  ← redactionBanner
|  Bu delil paylaşım öncesi         |
|  manuel olarak sansürlenmeli.    |
|  [Sansür durumunu güncelle]       |
+----------------------------------+
|  Metadata                         |
|  Tür:        [Fatura ▾]           |
|  Durum:      [Alındı ▾]           |
|  Hassasiyet: [Kişisel ▾]          |
|  Tarih:      2026-03-12          |
|  SHA-256:    ab12cd34... (copy)  |
|  Tarama:     Temiz ✓              |
+----------------------------------+
|  Bağlı olduğu vakıalar (2)       |
|    • Sözleşme imzalandı          |
|    • Ödeme yapıldı               |
|  [+ Vaka bağla]                   |
+----------------------------------+
|  Bağlı olduğu dilekçe bölümleri   |
|    • Delil listesi (Bölüm 7)     |
|    • Olaylar (Bölüm 5)           |
|  [+ Bölüm bağla]                 |
+----------------------------------+
|  [İndir]  [Sil]                  |
+----------------------------------+
```

### 9.4 `UploadDropzone`

- Drag-and-drop area + classic file picker fallback.
- Client-side validation (size, mime) for fast feedback; server is the source of truth.
- Per-file progress while uploading (XHR `progress` event).
- Success toast with "Detaya git" link, or error with the server's `message`.
- Deep-link pre-fill: `?type=invoice&relatedTo=fct_x` from a fact-editor context pre-fills those fields.

### 9.5 `EvidenceTimeline`

Toggle: `[Liste | Zaman Çizelgesi]`. Sorted by `occurredAt` (event date, not upload date) with a "no occurredAt" group at the bottom. Items with `redaction_state = needs_review` get a red leading dot.

### 9.6 `RedactionBanner`

States:
- `none` — not rendered
- `needs_review` — yellow banner: "Bu delilin paylaşım öncesi manuel olarak sansürlenmesi gerekir. Sansür notu: [notes]"
- `redacted` — green banner: "Bu delil sansürlenmiş ve paylaşıma uygun."
- `safe_to_share` — green banner: "Bu delil güvenli; ek belgelere bağlanabilir."

### 9.7 `EvidenceChecklistCard` + full-page checklist

Compact card at the top of the tab:

```
┌──────────────────────────────────────────────────────────┐
│  Kontrol listesi — Tüketici Şikayeti                  [↻]│
│  ████████░░░░  67% (4 / 6)                              │
│  Eksik: yazışma, banka kaydı                            │
│  [Tümünü gör →]                                          │
└──────────────────────────────────────────────────────────┘
```

Click `[Tümünü gör →]` navigates to `/delil/checklist`, a full-page view with the same list grouped by required vs. optional, each row showing present evidence (clickable to the detail panel) or an "Ekle" button that opens the upload dropzone pre-filtered to that type.

### 9.8 Hooks

In `apps/web/src/lib/hooks/`:

```ts
useEvidenceList(matterId, filters)        // { data, isLoading, error, refetch }
useEvidence(evidenceId)                    // single
useUploadEvidence(matterId)               // { upload, progress, error }
useUpdateEvidence(evidenceId)              // { update, isUpdating }
useEvidenceChecklist(matterId)             // { data, recompute, isStale }
useEvidenceFacts(evidenceId)               // linked facts
useEvidenceDownload(evidenceId)            // { download } — streams via signed API
useEvidenceTimeline(matterId)              // grouped by occurredAt
```

All use the existing `apiClient` in `apps/web/src/lib/api/` (already handles auth headers, request ids, error normalization).

### 9.9 Sidebar entry

`apps/web/src/components/app-shell/sidebar.tsx` adds a "Deliller" item under the matter workspace section. Only appears when a matter is active (same pattern as the other matter-scoped tabs).

### 9.10 Accessibility & responsive

- Dropzone is keyboard-operable: focus ring, `Enter`/`Space` opens picker, `Escape` cancels.
- List uses semantic `<table>`; on mobile (< 768px) it switches to stacked cards.
- All interactive elements have `aria-label` in Turkish.
- Color is not the only signal: status uses both color and an icon; redaction state uses a banner with text.
- Focus trap inside the detail slide-over; `Escape` closes.

---

## 10. Testing strategy

### 10.1 Test layers

| Layer | Location | What it proves | Tooling |
|---|---|---|---|
| `packages/storage` | `__tests__/*.test.ts` | LocalDiskAdapter: round-trips bytes, computes SHA-256, enforces size, rejects path traversal, returns null for missing. S3Adapter stub: every method throws. PassThroughScanner: always clean. | vitest, real `tmp` dirs |
| `packages/database` | `src/__tests__/evidence.test.ts` | New columns, new tables, migrations apply cleanly; repository functions return `Result` and never throw for expected failures; join-table inserts are atomic. | vitest + `DATABASE_URL_TEST` |
| `packages/legal-dsl` | `__tests__/evidence.test.ts` | Extended `Evidence` schema accepts new fields and rejects bad status / redaction values. | vitest |
| `packages/templates` | `__tests__/checklist.test.ts` | `getRequiredEvidenceTypes()` returns the array; missing field defaults to `[]` for old templates. | vitest |
| `apps/api` | `tests/evidence.test.ts` | Every route: 2xx happy path + each error code (401, 403, 404, 409, 413, 422). Multipart upload is parsed; mime allow-list is enforced; size cap is enforced; malware-positive fixture is rejected; checklist endpoint returns the expected view. | vitest + `buildApp` harness |
| `apps/api` | `tests/evidence-service.test.ts` | Service-layer orchestration: DSL ↔ table sync stays consistent; checklist recompute is deterministic; download stream is the same bytes that were uploaded. | vitest, in-memory storage adapter |
| `apps/web` | `src/test/evidence.test.tsx` | Component tests for the dropzone, list, detail panel, checklist card. | vitest + Testing Library |

### 10.2 Key fixtures

```ts
// tests/fixtures/evidence.ts
export function makeFakeEvidenceFile(opts: { mimeType?: string; sizeBytes?: number }): {
  stream: Readable;
  mimeType: string;
  size: number;
  filename: string;
};

export function makeMalwarePositiveFixture(): Readable;
// ^ magic bytes the (future) real scanner would flag

export function makeSampleEvidence(overrides?: Partial<LegalEvidence>): NewLegalEvidence;
export function makeSampleChecklist(
  present: EvidenceType[],
  missing: EvidenceType[],
): ChecklistView;
```

### 10.3 Critical scenarios (each its own `it`)

1. Upload — happy path, all field combinations.
2. Upload — exceeds `STORAGE_MAX_BYTES` → 413.
3. Upload — disallowed mime → 400.
4. Upload — fixture scanner returns `infected` → 422, tmp file removed.
5. Upload — concurrent uploads of the same file (different dslIds) → both succeed, no race.
6. List — filter by type + status, cursor pagination stable.
7. List — matter the user does not own → 403.
8. Get — missing → 404; soft-deleted → 404.
9. Update — non-lawyer tries to set `redacted` → 403.
10. Soft-delete — row hidden from list; byte file is NOT deleted (download still works for audit).
11. Download — audit row written with `evidence.download` action and the user-agent.
12. Link fact — DSL array updated AND join table updated AND same transaction.
13. Unlink fact — both removed atomically.
14. Checklist — fresh vs. stale flag.
15. Checklist — recompute after evidence upload reflects new state.
16. Checklist — empty template (`requiredEvidenceTypes: []`) returns `coveragePct: 100`.

### 10.4 Validation gate

Each PR runs and must pass:

```bash
pnpm --filter @hukukos/storage typecheck && pnpm --filter @hukukos/storage test
pnpm --filter @hukukos/database typecheck && pnpm --filter @hukukos/database test
pnpm --filter @hukukos/legal-dsl typecheck && pnpm --filter @hukukos/legal-dsl test
pnpm --filter @hukukos/templates typecheck && pnpm --filter @hukukos/templates test
pnpm --filter @hukukos/auth typecheck && pnpm --filter @hukukos/auth test
pnpm --filter @hukukos/api typecheck && pnpm --filter @hukukos/api test
pnpm --filter @hukukos/web typecheck && pnpm --filter @hukukos/web test
pnpm typecheck
pnpm lint
```

---

## 11. PR slicing and rollout

### PR1 — `feat(storage,db): storage package and evidence migration`

- New `packages/storage` package: interface, LocalDiskAdapter, S3Adapter stub, MalwareScanner, errors, path-safety, config.
- New `packages/core` errors: `MalwareDetectedError`.
- `packages/database` migration: new columns on `legal_evidence`, new `evidence_fact_links` table, new `evidence_checklist_status` table; down migration kept for completeness.
- `packages/auth` adds `evidence:read` / `evidence:write` / `evidence:finalize`.
- 0 routes, 0 UI. All wiring is internal.
- Tests: storage round-trip, path-safety, database migration smoke, repository skeleton (functions can be no-op stubs).
- **Gate:** typecheck, lint, tests, build all green.

### PR2 — `feat(dsl,templates,db): evidence DSL + auth + templates + repositories`

- `packages/legal-dsl` extends `Evidence` schema with new fields and adds `EvidenceChecklistView`.
- `packages/templates` adds `requiredEvidenceTypes` to `Template`; `getRequiredEvidenceTypes()` helper.
- `packages/database/src/repositories/evidence.ts` and `evidence-checklist.ts` complete.
- `syncEvidenceRowFromDsl` helper lives here.
- Still 0 routes, 0 UI. All wiring is internal.
- Tests: DSL schema validation, template helper, repository functions (round-trip, transactional consistency).
- **Gate:** typecheck, lint, tests, build all green.

### PR3 — `feat(api): evidence service and routes`

- `apps/api/src/services/evidence-service.ts` — full implementation.
- `apps/api/src/services/evidence-checklist.ts` — full implementation.
- `apps/api/src/routes/evidence.ts` — all 11 routes.
- Container wiring in `apps/api/src/container.ts` and `app.ts`.
- OpenAPI registration.
- `FixtureScanner` exported for tests.
- 11 routes live; UI not built yet — Postman/curl can exercise them.
- Tests: route-level happy + error paths, service-layer orchestration, DSL sync, checklist determinism.
- **Gate:** typecheck, lint, tests, build all green.

### PR4 — `feat(web): Delil tab`

- New `app/(app)/isler/[matterId]/delil/` page + sub-route.
- All `components/evidence/*` components.
- Hooks in `lib/hooks/`.
- i18n strings (lawyer + citizen variants).
- Sidebar link.
- Tests: component tests for the dropzone, list, detail panel, checklist card.
- **Gate:** typecheck, lint, tests, build all green. Manual smoke: upload → list → detail → checklist → fact link.

### Rollout summary

| PR | New surface | Risk | Reversible by |
|---|---|---|---|
| PR1 | storage pkg, schema columns | low | down migration drops new tables/columns |
| PR2 | DSL, auth, templates, repos | low | git revert |
| PR3 | 11 API routes | medium | git revert (unregistered routes) |
| PR4 | New tab + components | low | git revert (no caller depends on the tab yet) |

---

## 12. Open risks and follow-ups

| Risk | Why it matters | Mitigation |
|---|---|---|
| PassThroughScanner always returns `clean` | A real malware file could land in the bucket | Interface is proven via `FixtureScanner` in tests; swap to ClamAV is a one-line container change. Production deploys MUST use a real scanner. |
| S3StorageAdapter throws on every method | Production deploys using `STORAGE_BACKEND=s3` will 501 | Document this in `.env.example` and the runbook; the follow-up PR is a one-day add. |
| LocalDiskStorageAdapter not production-grade | Multi-instance or cloud-native deploys will lose data | Suitable for dev and small single-node prod; a follow-up wires S3. |
| No pre-signed URLs | Uploads of >50 MB or >100 concurrent uploads will bottleneck the API | The adapter interface doesn't preclude pre-signed URLs; a follow-up adds a `presignPut()` method. |
| Redaction is metadata-only | A user with `redactionState = 'redacted'` but who forgot to actually redact will leak PII | The doc generator renders `[DOSYA — İNCELENECEK]` for any `redactionState !== 'redacted' || !== 'safe_to_share'`. UI surfaces a yellow banner. Lawyer review is the last line of defense. |
| Re-upload replaces; no versioning | An accidental re-upload loses the prior file | A user can `softDelete` and re-upload if they realize the mistake. Versioning is a future enhancement. |
| `evidence_checklist_status` cache can drift from reality | If recompute fails silently, the user sees stale data | The endpoint returns `isStale: true` when `MAX(received_at) > last_recomputed_at`; the UI shows a "Yenile" hint. |
| `MalwareDetectedError` and `SizeLimitError` are new error types | Existing tests in other packages won't expect them | Localized to the new routes; no other package imports them. |

### Follow-up spec candidates

- Real ClamAV / VirusTotal integration (interface in place; one impl).
- S3 / R2 SDK wiring (interface in place; one impl).
- Pre-signed URL upload mode (additive on the same interface).
- File versioning / supersession chain.
- Per-fact evidence quality scoring (would feed the agent engine).
- Evidence OCR / text extraction (would feed retrieval).
- Bulk upload via ZIP.
- Cross-matter evidence.
- Pixel-level PDF / image redaction in the UI.
- Per-matter evidence ACL (not needed in v1; needed if a firm shares matters with outside counsel).
