# HukukOS Safety, Compliance, Privacy, and Guardrails — Design Spec

| Field | Value |
|---|---|
| Status | APPROVED — sections 1–7 |
| Date | 2026-06-08 |
| Owner | HukukOS engineering |
| Target branch | `main` |
| Implementation | 5 sliced PRs (PR1 → PR5) |

---

## 1. Decisions Locked

| # | Decision | Rationale |
|---|---|---|
| D1 | Replace 4-role enum (`admin`/`lawyer`/`user`/`agent`) with 5-role enum (`owner`/`lawyer`/`staff`/`citizen`/`viewer`) via Drizzle migration | Matches the deliverable; the existing 4 roles are not used in production yet, so the rename is safe |
| D2 | New `@hukukos/safety` domain package; pure functions, no I/O, no infra | Lets API, web, document-generator, mcp-server reuse the same primitives; testable in isolation |
| D3 | High-risk matters get a **hard-block** by default; override requires `actorRole ≥ lawyer` AND `lawyerReviewAcknowledged: true` on the request payload | "Owners who are also lawyers" is the override path; non-lawyer owners cannot override. Enforces "do not create overconfident legal conclusions" |
| D4 | Soft-delete only; hard-delete is a placeholder 501 endpoint behind `ENABLE_HARD_DELETE` env flag | Soft-delete is reversible and auditable; hard-delete requires a future retention-runner |
| D5 | High-risk list = `{criminal, family, custody, immigration, health, urgent_deadline, statute_of_limitations, large_financial, eviction, employment_termination}` | Matches the deliverable list verbatim |
| D6 | Minimization is **drop-by-default**; allowlist per export destination | Simpler than per-caller configuration; safer default |
| D7 | Pino redaction paths are the canonical secret-leak guard; `redactForLog()` from `@hukukos/safety` mirrors the path list for non-Pino loggers | Pino redaction is the only path that is actually applied to the log stream |
| D8 | Per-route rate-limit budgets via `routeOptions.config.rateLimit`; default budget 120/min/user | In-process placeholder remains; the same config object will switch to Redis-backed store later |
| D9 | LLM cost cap is a no-op guard gated by `ENABLE_LLM_COST_TRACKING`; the `_llm_cost_today` field IS added to `legal_matters` | "Placeholder" means a real schema field with a no-op enforcement so the next phase can wire it |
| D10 | Implementation lands as 5 PRs in dependency order | Each PR is independently mergeable; foundation in PR1 is fully testable without touching any other package |

### Out of scope (deferred)

- Real CAPTCHA verification (HukukOS will integrate with hCaptcha in a later phase)
- Real Redis-backed rate limiting
- Real LLM cost tracking from agent-engine
- WAF / IP blocklist enforcement beyond the env-config placeholder
- Hard-delete retention runner

---

## 2. Package Layout — `@hukukos/safety`

```
packages/safety/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── README.md
└── src/
    ├── index.ts              # barrel
    ├── classification.ts     # classifyHighRisk
    ├── claims.ts             # detectUnsupportedClaims
    ├── redaction.ts          # redactSecrets, redactSecretsDeep, redactForLog
    ├── minimization.ts       # minimizeForExport
    ├── policy.ts             # evaluatePolicy
    ├── constants.ts          # GLOBAL_DISCLAIMER_TR/EN, HIGH_RISK_BANNER_TR
    └── __tests__/
        ├── classification.test.ts
        ├── claims.test.ts
        ├── redaction.test.ts
        ├── minimization.test.ts
        ├── policy.test.ts
        └── constants.test.ts
```

`packages/safety/package.json` declares no infra dependencies; only `typescript`, `vitest`, and `eslint` from the workspace.

### 2.1 Public API

```ts
// classification.ts
export type HighRiskCategory =
  | 'criminal' | 'family' | 'custody' | 'immigration' | 'health'
  | 'urgent_deadline' | 'statute_of_limitations' | 'large_financial'
  | 'eviction' | 'employment_termination';

export interface HighRiskAssessment {
  isHighRisk: boolean;
  categories: HighRiskCategory[];
  reasons: string[];
  requiresLawyerReview: true;   // always true
}

export function classifyHighRisk(input: {
  domain?: string; workflowType?: string;
  facts: string[]; fields: Record<string, unknown>;
}): HighRiskAssessment;

// claims.ts
export interface ClaimSupport {
  claim: string;
  hasSource: boolean;
  sourceId?: string;
  sourceLabel?: string;
}

export function detectUnsupportedClaims(
  text: string,
  sourcesById: Map<string, { id: string; label: string }>,
): ClaimSupport[];

// redaction.ts
export interface RedactOptions { allow?: RegExp[]; }

export const SECRET_PATTERNS: readonly RegExp[];
export function redactSecrets(input: string, opts?: RedactOptions): string;
export function redactSecretsDeep<T>(value: T, opts?: RedactOptions): T;
export function redactForLog<T>(value: T): T;

// minimization.ts
export type ExportDestination = 'audit_log' | 'mcp_response' | 'document' | 'public';
export const ALLOWLIST: Readonly<Record<ExportDestination, ReadonlySet<string>>>;
export function minimizeForExport<T extends Record<string, unknown>>(
  value: T, destination: ExportDestination,
): Partial<T>;

// policy.ts
import type { Role } from '@hukukos/auth';
export type PolicyAction =
  | 'document.generate' | 'source.retrieve' | 'mcp.call' | 'export' | 'delete';

export type PolicyDecision =
  | { allow: true;  warnings: string[] }
  | { allow: false; reason: string; remediation: string };

export interface PolicyInput {
  action: PolicyAction;
  actorRole: Role;
  highRisk?: HighRiskAssessment;
  unsupportedClaims?: ClaimSupport[];
  payload: Record<string, unknown>;
  acknowledged?: boolean;
}

export function evaluatePolicy(input: PolicyInput): PolicyDecision;

// constants.ts
export const GLOBAL_DISCLAIMER_TR: string;
export const GLOBAL_DISCLAIMER_EN: string;
export const HIGH_RISK_BANNER_TR: string;
```

---

## 3. RBAC — 5 roles, 9 permissions

### 3.1 Permission matrix

| Permission | owner | lawyer | staff | citizen | viewer |
|---|---|---|---|---|---|
| `cases:read`         | ✓ | ✓ | ✓ | ✓* | ✓ |
| `cases:write`        | ✓ | ✓ | ✓ | ✓* |   |
| `documents:read`     | ✓ | ✓ | ✓ | ✓* | ✓ |
| `documents:write`    | ✓ | ✓ | ✓ | ✓* |   |
| `documents:finalize` | ✓ | ✓ |   |   |   |
| `precedents:write`   | ✓ | ✓ |   |   |   |
| `sources:read`       | ✓ | ✓ | ✓ | ✓ | ✓ |
| `sources:write`      | ✓ |   |   |   |   |
| `audit:read`         | ✓ | ✓ (own org) |   |   | ✓ (own org) |
| `matter:delete`      | ✓ |   |   |   |   |
| `admin:users`        | ✓ |   |   |   |   |

*citizens only see resources where `createdBy = self` — enforced by the existing `scope: { kind: 'self', userId }` filter.

### 3.2 Drizzle migration — `0003_role_v2.sql`

```sql
-- 1. Rename old values
ALTER TYPE user_role RENAME VALUE 'admin' TO 'owner';
ALTER TYPE user_role RENAME VALUE 'user'  TO 'citizen';
ALTER TYPE user_role RENAME VALUE 'agent' TO 'viewer';
-- 'lawyer' keeps its name

-- 2. Add the new 'staff' value (cannot be in a transaction with other DDL)
ALTER TYPE user_role ADD VALUE 'staff' BEFORE 'citizen';

-- 3. New column on legal_matters for LLM cost cap placeholder
ALTER TABLE legal_matters
  ADD COLUMN llm_cost_today_usd numeric(10, 4) NOT NULL DEFAULT 0,
  ADD COLUMN llm_cost_window_started_at timestamp with time zone;

-- 4. Soft-delete column on legal_matters (idempotent)
ALTER TABLE legal_matters
  ADD COLUMN IF NOT EXISTS deleted_at timestamp with time zone;
```

The migration is generated by Drizzle and applied via `pnpm --filter @hukukos/database migrate`. The Drizzle schema (`packages/database/src/schema/enums.ts`) updates to:

```ts
export const userRoleEnum = pgEnum('user_role', [
  'owner', 'lawyer', 'staff', 'citizen', 'viewer',
]);
```

### 3.3 `@hukukos/auth` permission table

```ts
// packages/auth/src/rbac.ts
export type Role = 'owner' | 'lawyer' | 'staff' | 'citizen' | 'viewer';

export type Permission =
  | 'cases:read' | 'cases:write'
  | 'documents:read' | 'documents:write' | 'documents:finalize'
  | 'precedents:write'
  | 'sources:read' | 'sources:write'
  | 'audit:read'
  | 'matter:delete'
  | 'admin:users';

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  owner:  new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','documents:finalize','precedents:write','sources:read','sources:write','audit:read','matter:delete','admin:users']),
  lawyer: new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','documents:finalize','precedents:write','sources:read','audit:read']),
  staff:  new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','sources:read']),
  citizen:new Set<Permission>(['cases:read','cases:write','documents:read','documents:write','sources:read']),
  viewer: new Set<Permission>(['cases:read','documents:read','sources:read','audit:read']),
};
```

### 3.4 `requirePermission` policy for high-risk hard-block

- `evaluatePolicy` returns `allow: false` for high-risk matters when:
  - `actorRole` ∉ `{lawyer, owner}` AND `actorRole === 'lawyer'` is required (owner alone is not enough), OR
  - `unsupportedClaims.length > 0` regardless of `acknowledged` (the safety rule "always show missing evidence" is absolute), OR
  - `acknowledged !== true`.
- The override path requires `actorRole === 'lawyer'` AND `acknowledged === true`.
- `evaluatePolicy` does not consult the DB; the caller is responsible for calling `classifyHighRisk` and `detectUnsupportedClaims` first.

---

## 4. Audit Coverage

### 4.1 New audit actions

| Action | Where | Resource kind | Resource id source |
|---|---|---|---|
| `matter.create`      | matters route (exists) | matter | response.id |
| `matter.update`      | matters route (exists) | matter | params.id |
| `matter.intake`      | matters route (exists) | matter | params.id |
| `matter.delete`      | **new** matters route | matter | params.id |
| `document.generate`  | **new** documents route | document | response.id |
| `document.finalize`  | **new** documents route (placeholder 501) | document | params.id |
| `source.retrieve`    | **new** retrieve + RAG routes | retrieval_run | response.runId |
| `mcp.call`           | **new** MCP server `CallToolRequestSchema` | mcp_tool | tool name |
| `mcp.token.create`   | **new** mcp-tokens route | mcp_token | response.id |
| `mcp.token.revoke`   | **new** mcp-tokens route | mcp_token | params.id |
| `export.create`      | **new** exports route family | export | response.id |
| `policy.deny`        | **new** abuse middleware | — | `{route, reason}` |
| `rate_limit.hit`     | **new** rate-limit middleware | — | `{route, key}` |

### 4.2 Audit middleware change

`apps/api/src/middleware/audit.ts` gains:

- `audit.recordCustom(entry)` for handlers that need to log events the onResponse hook misses (e.g. early `policy.deny`).
- `config.audit.actorRequired: boolean` (default `true`) — set to `false` on public routes that nonetheless need to record events (e.g. anonymous source retrieval from the public RAG endpoint).
- A `detailsAllowlist: ReadonlySet<string>` so the middleware never serializes fields outside the allowlist into `details` (defense in depth — the `details` callback is responsible, but the middleware provides a second line).

### 4.3 Log redaction

`apps/api/src/container.ts` (or wherever the Pino logger is built) gains:

```ts
import { REDACT_LOG_PATHS } from '@hukukos/safety/redaction';

const logger = createLogger({
  service: 'api',
  redact: {
    paths: [...REDACT_LOG_PATHS],
    censor: '[REDACTED]',
  },
});
```

`REDACT_LOG_PATHS` is exported from `@hukukos/safety` and contains:

```ts
[
  '*.password', '*.token', '*.secret', '*.authorization',
  '*.jwt', '*.apiKey', '*.tcKimlikNo', '*.tckn', '*.iban',
  '*.cardNumber', '*.refreshToken', '*.accessToken',
  'req.headers.authorization', 'req.headers.cookie',
  'req.body.password', 'req.body.token', 'req.body.refreshToken',
]
```

The worker and MCP server loggers gain the same configuration.

---

## 5. Deletion Flow

### 5.1 `DELETE /v1/matters/:id`

```
preHandler: requirePermission('matter:delete') + ensureOwnership

handler:
  db.tx(async (tx) => {
    const updated = await tx.update(legalMatters)
      .set({ deletedAt: new Date() })
      .where(and(eq(legalMatters.id, id), isNull(legalMatters.deletedAt)))
      .returning({ id: legalMatters.id });
    if (updated.length === 0) throw new NotFoundError('Matter not found');
    await tx.update(legalMatterEvents).set({ isArchived: true }).where(eq(legalMatterEvents.matterId, id));
    await tx.update(legalFacts).set({ isArchived: true }).where(eq(legalFacts.matterId, id));
    await tx.update(legalEvidence).set({ isArchived: true }).where(eq(legalEvidence.matterId, id));
    await tx.update(generatedDocuments).set({ isArchived: true }).where(eq(generatedDocuments.matterId, id));
    await tx.update(retrievalRuns).set({ isArchived: true }).where(eq(retrievalRuns.matterId, id));
    await tx.update(agentRuns).set({ isArchived: true }).where(eq(agentRuns.matterId, id));
  });

audit.recordCustom({ action: 'matter.delete', resourceKind: 'matter', resourceId: id, details: { soft: true, cascade: ['legal_matter_events','legal_facts','legal_evidence','generated_documents','retrieval_runs','agent_runs'] } });

reply.status(204);
```

### 5.2 `POST /v1/admin/matters/:id/purge` (placeholder)

Handler returns `501` unless `process.env.ENABLE_HARD_DELETE === 'true'`. The hard-delete SQL is **not** implemented in this phase; the route is the contract surface only.

### 5.3 List/get queries

Every existing list query (matters, documents, agent-runs, retrieval-runs) gains `where(deletedAt is null)` / `where(isArchived = false)`. Tested per-endpoint.

---

## 6. UI — Global Disclaimer + High-Risk Warnings

### 6.1 `<LegalDisclaimer />`

- `apps/web/src/components/legal-disclaimer/legal-disclaimer.tsx`
- Variants: `global` (compact, top banner), `document` (used in viewer + export confirmation), `marketing` (only on the landing page if needed; default is none).
- Renders `<aside role="note" aria-label="Yasal uyarı">` with i18n text.
- Mounted in the authenticated `(app)` segment via a new `DisclaimerGate` client component:
  - The component reads the i18n key and renders the global variant at the top of every authenticated page.
  - Marketing routes (`(marketing)`) opt out by default.

### 6.2 `<HighRiskWarning />`

- `apps/web/src/components/safety/high-risk-warning.tsx`
- Renders an amber `AlertTriangle` banner with the triggered categories and a call-to-action that opens the matter in the lawyer review view.
- Used on the matter detail page and the document viewer.

### 6.3 `<UnsupportedClaimsWarning />`

- `apps/web/src/components/safety/unsupported-claims-warning.tsx`
- Collapsible list of claims without a source. Surfaces in the document viewer when the document route returns `X-HukukOS-Unsupported-Claims > 0`.

### 6.4 `<AcknowledgementDialog />`

- `apps/web/src/components/safety/acknowledgement-dialog.tsx`
- Calls `evaluatePolicy` on the client. If policy denies, the dialog forces a checkbox ("Hukuki tavsiye niteliği taşımadığını ve avukat tarafından incelenmesi gerektiğini onaylıyorum") before the request is sent. The flag is posted as `acknowledged: true` in the request body.

### 6.5 Document disclaimer uplift

`packages/document-generator/src/builder.ts` gains `BuildOptions.includeHighRiskBanner: boolean`. When `true`, the disclaimer section prepends the high-risk banner above `DEFAULT_DISCLAIMER`. The web document viewer passes this flag based on `classifyHighRisk(matter)` result.

---

## 7. Rate-Limit + Abuse Placeholders

### 7.1 Per-route budgets

```ts
// apps/api/src/middleware/rate-limit.ts
export const ROUTE_BUDGETS = {
  'auth.login':          { budgetPerMinute: 10,  scope: 'ip'   },
  'mcp.call':            { budgetPerMinute: 60,  scope: 'user' },
  'document.generate':   { budgetPerMinute: 30,  scope: 'user' },
  'source.retrieve':     { budgetPerMinute: 60,  scope: 'user' },
  'export.create':       { budgetPerMinute: 10,  scope: 'user' },
  'matter.create':       { budgetPerMinute: 30,  scope: 'user' },
  'default':             { budgetPerMinute: 120, scope: 'user' },
} as const;
```

Routes opt in via `config: { rateLimit: 'document.generate' }`. The placeholder limiter stays in-process.

### 7.2 `registerAbuseGuards(app, cfg)`

`apps/api/src/middleware/abuse.ts`:

- **Doc-length cap** — `cfg.maxDocLengthBytes` (default `262_144`). Rejects with `413 PAYLOAD_TOO_LARGE`. Audit: `policy.deny { reason: 'doc_too_large' }`.
- **Attachment count cap** — `cfg.maxAttachments` (default `25`). Audit: `policy.deny { reason: 'too_many_attachments' }`.
- **LLM cost cap** — when `process.env.ENABLE_LLM_COST_TRACKING === 'true'`, reads `legal_matters.llm_cost_today_usd` and rejects when adding the request would exceed `cfg.maxLlmCostPerMatterUsd` (default `5.00`). When the env flag is off, the guard is a no-op. Audit: `policy.deny { reason: 'llm_cost_cap' }`.
- **CAPTCHA placeholder** — when `cfg.captchaRequired` is true, `auth.login` and `mcp.token.create` return `503 CAPTCHA_REQUIRED` with `X-HukukOS-Captcha-Token: required`. The header signals to a future client integration to solve a CAPTCHA; the server does not verify one.
- **IP blocklist placeholder** — if `process.env.HUKUKOS_BLOCKED_IPS` contains `req.ip`, return `403 BLOCKED`. Audit: `policy.deny { reason: 'ip_blocked' }`.

---

## 8. Tests (counts are minimums; real tests must be ≥ these)

| PR | Suite | Min tests |
|---|---|---|
| PR1 | `@hukukos/safety` | 40 |
| PR2 | RBAC migration + permission table | 25 |
| PR3 | Audit + delete + redaction + exports | 30 |
| PR4 | UI (RTL + a11y) | 12 |
| PR5 | Abuse + rate-limit | 10 |
| **Total** | | **117** |

### 8.1 Critical scenarios (each gets its own `it`)

- High-risk matter hard-block: `evaluatePolicy` returns `allow: false` for `document.generate` when `actorRole === 'owner'` even with `acknowledged: true`.
- High-risk matter override: returns `allow: true` for `actorRole === 'lawyer'` AND `acknowledged: true`.
- Unsupported claim absolute block: returns `allow: false` for any high-risk matter when `unsupportedClaims.length > 0`.
- TCKN redaction: a 11-digit string is redacted in `redactSecrets` output.
- Luhn-validated card: a synthetic card number is redacted; a non-Luhn number is left alone.
- Soft delete cascades: a matter with 3 events, 2 facts, 1 document, 1 retrieval run → all 7 rows marked `is_archived = true` after `DELETE /v1/matters/:id`.
- Cross-org isolation: a `lawyer` in org A cannot `DELETE` a matter in org B (returns 403).
- Log redaction: a request body containing a JWT does not appear in the captured log stream.

### 8.2 Validation gate (run before each PR)

```bash
pnpm --filter @hukukos/safety typecheck
pnpm --filter @hukukos/safety test
pnpm --filter @hukukos/api typecheck
pnpm --filter @hukukos/api test
pnpm --filter @hukos/document-generator typecheck
pnpm --filter @hukukos/document-generator test
pnpm --filter @hukukos/web typecheck
pnpm --filter @hukukos/web test
pnpm typecheck
pnpm lint
```

CI must be green for each PR.

---

## 9. PR Slicing

### PR1 — `@hukukos/safety` package (no other changes)

- New package, all 6 modules, all constants.
- 40+ unit tests.
- No other package imports from it yet (kept self-contained).
- Atomic commit: `feat(safety): add @hukukos/safety package`.

### PR2 — RBAC migration + 5 roles

- Drizzle migration `0003_role_v2.sql`.
- `@hukukos/auth` rbac.ts: 5 roles, 9 permissions.
- `apps/api/src/middleware/auth.ts`: header enum updated; `requirePermission` table consumed.
- `users.role` enum values rotated; existing test helpers updated.
- `audit-logs` route uses `audit:read` instead of `admin:users`.
- 25+ tests.
- Atomic commit: `feat(auth): migrate to 5-role RBAC (owner/lawyer/staff/citizen/viewer)`.

### PR3 — Audit coverage + deletion + log redaction + exports

- New `audit.recordCustom`.
- 11 new audit action codes (matter.delete, document.generate, document.finalize, source.retrieve, mcp.call, mcp.token.create, mcp.token.revoke, export.create, policy.deny, rate_limit.hit).
- `DELETE /v1/matters/:id` (soft-delete with cascade).
- `POST /v1/admin/matters/:id/purge` (501 placeholder).
- `GET /v1/exports/:kind` (4 kinds).
- Pino redaction in API + worker + MCP loggers.
- 30+ tests.
- Atomic commit: `feat(api): audit coverage, soft-delete, exports, log redaction`.

### PR4 — UI

- `<LegalDisclaimer />` + `useLegalDisclaimer()`.
- `<HighRiskWarning />`, `<UnsupportedClaimsWarning />`, `<AcknowledgementDialog />`.
- `DisclaimerGate` mounted in `(app)` layout.
- Document viewer passes `includeHighRiskBanner` to the builder.
- 12+ tests (RTL + a11y).
- Atomic commit: `feat(web): safety UI (global disclaimer, high-risk warnings, acknowledgement)`.

### PR5 — Abuse placeholders

- `ROUTE_BUDGETS` config; `registerAbuseGuards`.
- Doc-length, attachment count, LLM cost, CAPTCHA, IP blocklist.
- 10+ tests.
- Atomic commit: `feat(api): abuse placeholders (rate-limit, doc-length, LLM cost, CAPTCHA, IP block)`.

---

## 10. Rollout

- All 5 PRs land on a feature branch off `main`.
- PR2 is the only migration; staging must run `pnpm --filter @hukukos/database migrate` after merge.
- Feature flag `HUKUKOS_SAFETY_V1` (default off in prod) gates the new audit action codes so legacy audit consumers can ignore them. The safety middleware itself is unconditional.
- Production rollout: PR1 → PR2 (after staging migration verifies) → PR3 → PR4 → PR5, in that order.
- Rollback: each PR is independently revertible; the migration is forward-only (PG enum values cannot be removed cheaply; a future migration can re-add the old names if needed).

---

## 11. Open risks and follow-ups

- The PG enum rename is a one-way door in production. We mitigate by keeping the value labels stable (no functional code depends on the old label, only on the permission table).
- `_llm_cost_today_usd` is reset by a future worker job; that worker is out of scope.
- CAPTCHA placeholder returns 503, which is not great UX. The trade-off is explicit: a 503 with a clear header beats a fake 200.
- The "lawyer must override" path means an org's owner cannot generate a high-risk document themselves. If a real customer needs that, we revisit in a future phase by introducing a `legal_supervisor` role.
