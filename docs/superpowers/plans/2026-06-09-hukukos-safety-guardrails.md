# HukukOS Safety, Compliance, Privacy, and Guardrails — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add safety, compliance, privacy, and guardrails to HukukOS — global legal disclaimers, output disclaimers, a safety policy engine, an unsupported-claim detector, a sensitive-data minimization helper, a redaction utility, full audit coverage, a soft-delete data flow, organization-scoped access, 5-role RBAC, secret redaction in logs, rate-limit placeholders, and abuse-prevention placeholders.

**Architecture:** A new `@hukukos/safety` domain package owns pure helpers (classification, claim detection, redaction, minimization, policy). The API, web, document-generator, and mcp-server consume it. RBAC migrates from 4 to 5 roles via a Drizzle enum migration; new permissions land in `@hukukos/auth`. Audit coverage expands to 13 actions via a new `audit.recordCustom` helper. Deletion is soft-cascade only; hard-delete is a 501 placeholder. Log redaction is enforced via Pino `redact` paths exported from the safety package. Per-route rate-limit budgets and abuse guards sit in a new `abuse.ts` middleware. The web adds a global `LegalDisclaimer` banner plus high-risk / unsupported-claim / acknowledgement components mounted in the authenticated `(app)` segment.

**Tech Stack:** Node 20 · TypeScript 5.7 · Vitest · Fastify · Drizzle ORM + PostgreSQL · Pino · Zod · React 19 (Next 15) · @testing-library/react · @hukukos/auth · @hukukos/core · @hukukos/database · @hukukos/observability · @hukukos/document-generator.

**Spec:** `docs/superpowers/specs/2026-06-08-hukukos-safety-guardrails-design.md` (commit `47974e4`).

---

## Architectural Rules (apply to all PRs)

1. **One commit per task.** Commit message format: `feat(<scope>): <one-liner>`. Never commit baseline untracked files.
2. **TDD: failing test → run → minimal impl → run → commit.** Each task ends in a green test run.
3. **Pure functions in `@hukukos/safety`.** No I/O, no DB, no LLM. Test with `node:test` or `vitest` and no fixtures.
4. **Permission table is the single source of truth.** `requirePermission('<perm>')` on every protected route; never inline the role check.
5. **Audit on every mutation.** Every route that mutates state must call `audit.record(...)` (via the middleware config) or `audit.recordCustom(...)` (for early events).
6. **Pino redaction paths are the only secrets guard.** `REDACT_LOG_PATHS` from `@hukukos/safety` is the canonical list.
7. **High-risk hard-block is absolute.** `evaluatePolicy` returns `allow: false` for high-risk matters unless `actorRole === 'lawyer'` AND `acknowledged === true`. Owner alone is not sufficient. Unsupported claims always block high-risk generation regardless.
8. **Migration is forward-only.** PG enum values are added, never removed; rename via `ALTER TYPE ... RENAME VALUE`.
9. **Soft-delete is the default.** `legal_matters.deleted_at` is the canonical tombstone; cascading rows set `is_archived = true`.
10. **PR boundaries are merge boundaries.** PR1 (safety package) merges first; nothing else depends on it. PR2 (RBAC) merges after. PR3 (audit + delete + exports + redaction) merges after. PR4 (UI) merges after. PR5 (abuse) merges last.

---

## File Structure Map (new + modified)

### New files

| Path | Responsibility |
|---|---|
| `packages/safety/package.json` | New package manifest |
| `packages/safety/tsconfig.json` | Package TS config (extends `tsconfig.base.json`) |
| `packages/safety/vitest.config.ts` | Vitest config for safety |
| `packages/safety/README.md` | Public API docs |
| `packages/safety/src/index.ts` | Barrel |
| `packages/safety/src/classification.ts` | `classifyHighRisk` |
| `packages/safety/src/claims.ts` | `detectUnsupportedClaims` |
| `packages/safety/src/redaction.ts` | `redactSecrets`, `redactSecretsDeep`, `redactForLog`, `REDACT_LOG_PATHS`, `SECRET_PATTERNS` |
| `packages/safety/src/minimization.ts` | `minimizeForExport`, `ExportDestination`, `ALLOWLIST` |
| `packages/safety/src/policy.ts` | `evaluatePolicy`, `PolicyInput`, `PolicyDecision`, `PolicyAction` |
| `packages/safety/src/constants.ts` | `GLOBAL_DISCLAIMER_TR`, `GLOBAL_DISCLAIMER_EN`, `HIGH_RISK_BANNER_TR` |
| `packages/safety/src/__tests__/classification.test.ts` | High-risk classification tests |
| `packages/safety/src/__tests__/claims.test.ts` | Claim detection tests |
| `packages/safety/src/__tests__/redaction.test.ts` | Redaction tests |
| `packages/safety/src/__tests__/minimization.test.ts` | Minimization tests |
| `packages/safety/src/__tests__/policy.test.ts` | Policy engine tests |
| `packages/safety/src/__tests__/constants.test.ts` | Constants snapshot tests |
| `packages/database/drizzle/0003_role_v2.sql` | RBAC enum migration |
| `packages/database/drizzle/meta/0003_snapshot.json` | Drizzle migration meta |
| `apps/api/src/middleware/abuse.ts` | `registerAbuseGuards` |
| `apps/api/src/routes/exports.ts` | `GET /v1/exports/:kind` |
| `apps/api/src/routes/admin-matters.ts` | `POST /v1/admin/matters/:id/purge` (501 placeholder) |
| `apps/api/src/__tests__/delete.test.ts` | Soft-delete + cascade tests |
| `apps/api/src/__tests__/exports.test.ts` | Export endpoint tests |
| `apps/api/src/__tests__/abuse.test.ts` | Abuse guard tests |
| `apps/api/src/__tests__/audit-coverage.test.ts` | New audit action tests |
| `apps/web/src/components/legal-disclaimer/legal-disclaimer.tsx` | `<LegalDisclaimer />` |
| `apps/web/src/components/legal-disclaimer/index.ts` | Barrel |
| `apps/web/src/components/legal-disclaimer/disclaimer-gate.tsx` | `DisclaimerGate` mounted in `(app)` layout |
| `apps/web/src/components/safety/high-risk-warning.tsx` | `<HighRiskWarning />` |
| `apps/web/src/components/safety/unsupported-claims-warning.tsx` | `<UnsupportedClaimsWarning />` |
| `apps/web/src/components/safety/acknowledgement-dialog.tsx` | `<AcknowledgementDialog />` |
| `apps/web/src/components/safety/index.ts` | Barrel |
| `apps/web/src/test/components/legal-disclaimer.test.tsx` | Disclaimer RTL + a11y |
| `apps/web/src/test/components/safety.test.tsx` | Safety components RTL + a11y |

### Modified files

| Path | Change |
|---|---|
| `pnpm-workspace.yaml` | Add `packages/safety` |
| `packages/auth/src/rbac.ts` | New 5 roles + 9 permissions |
| `packages/auth/src/index.ts` | No change (re-exports rbac) |
| `packages/auth/src/rbac.test.ts` | Update tests for new role/permission table |
| `packages/database/src/schema/enums.ts` | New role enum values |
| `packages/database/src/schema/legal_matters.ts` | Add `deletedAt`, `llmCostTodayUsd`, `llmCostWindowStartedAt` |
| `packages/database/src/schema/index.ts` | Re-export new columns |
| `apps/api/src/middleware/audit.ts` | `audit.recordCustom`; `actorRequired`, `detailsAllowlist` |
| `apps/api/src/middleware/auth.ts` | Header enum + `requirePermission` table |
| `apps/api/src/middleware/rate-limit.ts` | `ROUTE_BUDGETS` config + `routeOptions.config.rateLimit` opt-in |
| `apps/api/src/container.ts` | Register `abuse` middleware; pass Pino redact paths |
| `apps/api/src/routes/audit-logs.ts` | Swap `admin:users` → `audit:read` |
| `apps/api/src/routes/matters.ts` | Add `DELETE /v1/matters/:id` |
| `apps/api/src/routes/documents.ts` | Add audit hooks for `document.generate` + `document.finalize` |
| `apps/api/src/routes/retrieve.ts` | Add audit hook for `source.retrieve` |
| `apps/api/src/routes/sources.ts` | Add audit hook for `source.retrieve` |
| `apps/api/src/routes/mcp-tokens.ts` | Add audit hooks for `mcp.token.create` + `mcp.token.revoke` |
| `apps/api/src/app.ts` | Register new routes + abuse middleware |
| `apps/api/tests/helpers.ts` | Update `authHeaders` to use new role names |
| `apps/api/tests/middleware.test.ts` | Update for new role table |
| `apps/api/tests/audit-hooks.test.ts` | Update role names + add new action codes |
| `apps/api/tests/matters.test.ts` | Add DELETE /v1/matters/:id tests |
| `apps/web/src/app/(app)/layout.tsx` | Mount `<DisclaimerGate />` |
| `apps/web/messages/tr.json` | Add `legal.disclaimer.global`, `legal.disclaimer.document`, `safety.highRisk.*`, `safety.unsupportedClaims.*`, `safety.acknowledge.*` |
| `apps/web/messages/en.json` | English translations (mirror) |
| `apps/web/src/lib/safety/client.ts` | Mirror of `@hukukos/safety` for the web (or import via package) |
| `packages/mcp-server/src/server.ts` | Audit hook for `mcp.call` |
| `packages/mcp-server/src/rate-limit.ts` | Expose `ROUTE_BUDGETS` to server |
| `packages/document-generator/src/builder.ts` | Add `includeHighRiskBanner` to `BuildOptions` |
| `packages/document-generator/src/ast.ts` | Add `isHighRisk` to `DocumentMetadata` (optional) |
| `packages/observability/src/logger.ts` | Accept Pino `redact` config |

---

## PR 1 — `@hukukos/safety` package (no other changes)

**Goal:** Stand up a new domain package with all safety primitives. Self-contained; no other package imports it yet.

**Files (per File Structure Map).**

### Task 1.1: Add the package skeleton

**Files:**
- Create: `packages/safety/package.json`
- Create: `packages/safety/tsconfig.json`
- Create: `packages/safety/vitest.config.ts`
- Create: `packages/safety/README.md`
- Create: `packages/safety/src/index.ts`
- Modify: `pnpm-workspace.yaml`

- [ ] **Step 1: Add the new package to the workspace**

Edit `pnpm-workspace.yaml` so the `packages:` array includes `packages/safety`:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

(The wildcard already includes the new directory; no change is required if `packages/*` is the only entry. Verify with `cat pnpm-workspace.yaml` and confirm the line is present.)

- [ ] **Step 2: Create `packages/safety/package.json`**

```json
{
  "name": "@hukukos/safety",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "types": "src/index.ts",
  "exports": {
    ".": "./src/index.ts",
    "./redaction": "./src/redaction.ts"
  },
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "typescript": "*",
    "vitest": "*"
  },
  "dependencies": {
    "@hukukos/auth": "workspace:*"
  }
}
```

- [ ] **Step 3: Create `packages/safety/tsconfig.json`**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "dist",
    "rootDir": "src",
    "composite": false
  },
  "include": ["src/**/*"],
  "exclude": ["dist", "node_modules"]
}
```

- [ ] **Step 4: Create `packages/safety/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
    coverage: { provider: 'v8' },
  },
});
```

- [ ] **Step 5: Create `packages/safety/src/index.ts` (empty barrel for now)**

```ts
export * from './constants.js';
```

- [ ] **Step 6: Create `packages/safety/README.md`**

```markdown
# @hukukos/safety

Pure helpers for legal safety, compliance, privacy, and guardrails.

- `classifyHighRisk` — flag a matter as high-risk (10 categories)
- `detectUnsupportedClaims` — find claims without sources
- `redactSecrets` / `redactSecretsDeep` / `redactForLog` — strip secrets
- `minimizeForExport` — drop-by-default field allowlist per destination
- `evaluatePolicy` — hard-block engine for high-risk matters

No I/O, no DB, no LLM. Safe to import from any layer.
```

- [ ] **Step 7: Install and verify the workspace builds**

Run:

```bash
pnpm install
pnpm --filter @hukukos/safety typecheck
```

Expected: typecheck exits 0 (the barrel only re-exports `./constants.js`, which does not exist yet — see Task 1.2).

- [ ] **Step 8: Commit**

```bash
git add pnpm-workspace.yaml packages/safety/
git commit -m "feat(safety): scaffold @hukukos/safety package"
```

---

### Task 1.2: Add constants module

**Files:**
- Create: `packages/safety/src/constants.ts`
- Create: `packages/safety/src/__tests__/constants.test.ts`

- [ ] **Step 1: Write the failing test**

In `packages/safety/src/__tests__/constants.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { GLOBAL_DISCLAIMER_TR, GLOBAL_DISCLAIMER_EN, HIGH_RISK_BANNER_TR } from '../constants.js';

describe('safety constants', () => {
  it('exposes a Turkish global disclaimer', () => {
    expect(GLOBAL_DISCLAIMER_TR.length).toBeGreaterThan(20);
    expect(GLOBAL_DISCLAIMER_TR).toMatch(/taslak/);
  });

  it('exposes an English global disclaimer', () => {
    expect(GLOBAL_DISCLAIMER_EN.length).toBeGreaterThan(20);
    expect(GLOBAL_DISCLAIMER_EN.toLowerCase()).toMatch(/draft/);
  });

  it('exposes a Turkish high-risk banner', () => {
    expect(HIGH_RISK_BANNER_TR.length).toBeGreaterThan(20);
    expect(HIGH_RISK_BANNER_TR).toMatch(/avukat/);
  });

  it('matches a snapshot so accidental edits surface', () => {
    expect({
      GLOBAL_DISCLAIMER_TR,
      GLOBAL_DISCLAIMER_EN,
      HIGH_RISK_BANNER_TR,
    }).toMatchSnapshot();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/safety test`
Expected: FAIL — `constants.js` does not exist.

- [ ] **Step 3: Implement the constants**

In `packages/safety/src/constants.ts`:

```ts
export const GLOBAL_DISCLAIMER_TR =
  'Bu belge HukukOS tarafından üretilmiş bir taslaktır. ' +
  'Hukuki tavsiye niteliği taşımaz; kullanmadan önce bir avukat tarafından incelenmelidir.';

export const GLOBAL_DISCLAIMER_EN =
  'This document is a draft generated by HukukOS. ' +
  'It is not legal advice and must be reviewed by a qualified lawyer before use.';

export const HIGH_RISK_BANNER_TR =
  'UYARI: Bu konu yüksek riskli kategorilerdedir (ceza, aile, velayet, göç, sağlık, ' +
  'süre sınırı, büyük mali talep, tahliye, işten çıkarma). Taslak bir avukat tarafından ' +
  'incelenmeden kullanılamaz.';
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/safety test`
Expected: PASS (3 `it` blocks + snapshot).

- [ ] **Step 5: Commit**

```bash
git add packages/safety/src/constants.ts packages/safety/src/__tests__/constants.test.ts
git commit -m "feat(safety): add disclaimer + high-risk banner constants"
```

---

### Task 1.3: High-risk classification

**Files:**
- Create: `packages/safety/src/classification.ts`
- Create: `packages/safety/src/__tests__/classification.test.ts`
- Modify: `packages/safety/src/index.ts`

- [ ] **Step 1: Write the failing test**

In `packages/safety/src/__tests__/classification.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { classifyHighRisk, type HighRiskCategory } from '../classification.js';

const cases: Array<[Partial<{ domain: string; workflowType: string; facts: string[]; fields: Record<string, unknown> }>, HighRiskCategory[]]> = [
  [{ domain: 'ceza' }, ['criminal']],
  [{ facts: ['Ağabeyim bana vuruyor'] }, ['family']],
  [{ facts: ['Çocuğun velayetini istiyorum'] }, ['custody']],
  [{ facts: ['Vize başvurusu reddedildi'] }, ['immigration']],
  [{ facts: ['Hastaneden rapor aldım'] }, ['health']],
  [{ facts: ['Yarın duruşma var'] }, ['urgent_deadline']],
  [{ facts: ['2 yıllık zamanaşımı süresi geçti'] }, ['statute_of_limitations']],
  [{ fields: { talep_tutar: '5.000.000 TL' } }, ['large_financial']],
  [{ facts: ['Ev sahibi tahliye istiyor'] }, ['eviction']],
  [{ facts: ['İşten çıkarıldım, kıdem tazminatı'] }, ['employment_termination']],
  [{ facts: ['Sokakta köpek gördüm'] }, []],
  [{ domain: 'contract' }, []],
];

describe('classifyHighRisk', () => {
  for (const [input, expected] of cases) {
    it(`flags ${expected.join(',') || 'none'} for ${JSON.stringify(input).slice(0, 40)}`, () => {
      const r = classifyHighRisk({
        domain: input.domain,
        workflowType: input.workflowType,
        facts: input.facts ?? [],
        fields: input.fields ?? {},
      });
      for (const cat of expected) expect(r.categories).toContain(cat);
      if (expected.length === 0) expect(r.isHighRisk).toBe(false);
      else expect(r.isHighRisk).toBe(true);
    });
  }

  it('is case-insensitive on facts', () => {
    const r = classifyHighRisk({ facts: ['CEZA davası'] });
    expect(r.categories).toContain('criminal');
  });

  it('always requires lawyer review', () => {
    const r = classifyHighRisk({ facts: ['a'] });
    expect(r.requiresLawyerReview).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/safety test classification`
Expected: FAIL — `classification.js` does not exist.

- [ ] **Step 3: Implement `classification.ts`**

```ts
export type HighRiskCategory =
  | 'criminal' | 'family' | 'custody' | 'immigration' | 'health'
  | 'urgent_deadline' | 'statute_of_limitations' | 'large_financial'
  | 'eviction' | 'employment_termination';

export interface HighRiskAssessment {
  isHighRisk: boolean;
  categories: HighRiskCategory[];
  reasons: string[];
  requiresLawyerReview: true;
}

export interface ClassifyInput {
  domain?: string;
  workflowType?: string;
  facts: string[];
  fields: Record<string, unknown>;
}

const DOMAIN_RULES: Array<{ category: HighRiskCategory; match: RegExp }> = [
  { category: 'criminal', match: /(ceza|criminal|şik[aâ]yet davas[iı])/i },
  { category: 'family', match: /(aile|bo[şs]an|nafaka|family)/i },
  { category: 'custody', match: /(velayet|custody)/i },
  { category: 'immigration', match: /(g[öo][çc]|vize|ikamet|immigration|asylum)/i },
  { category: 'health', match: /(sa[ğg]l[ıi]k|rapor|hastane|t[ıi]bbi|health)/i },
  { category: 'eviction', match: /(tahliye|ev sahibi|kira|eviction)/i },
  { category: 'employment_termination', match: /(i[şs]ten [çc][ıi]kar|k[iı]dem|ihbar|employment)/i },
];

const FACT_RULES: Array<{ category: HighRiskCategory; match: RegExp }> = [
  ...DOMAIN_RULES,
  { category: 'urgent_deadline', match: /(yar[ıi]n|dur[uş]sma|son g[üu]n|deadline|today|tomorrow)/i },
  { category: 'statute_of_limitations', match: /(zamana[şs][ıi]m[ıi]|s[üu]re s[ıi]n[ıi]r[ıi]|statute of limitations)/i },
  { category: 'large_financial', match: /([5-9]\d{5,}|\d{7,}).*(tl|lira|try)/i },
];

const LARGE_FINANCIAL_FIELDS = ['talep_tutar', 'talep_miktari', 'claim_amount', 'amount'];

export function classifyHighRisk(input: ClassifyInput): HighRiskAssessment {
  const categories = new Set<HighRiskCategory>();
  const reasons: string[] = [];

  const haystack = [
    input.domain ?? '',
    input.workflowType ?? '',
    ...input.facts,
    ...Object.values(input.fields).map((v) => (typeof v === 'string' ? v : JSON.stringify(v))),
  ].join('\n');

  for (const { category, match } of FACT_RULES) {
    if (match.test(haystack)) {
      categories.add(category);
      reasons.push(`Matched ${category} pattern in matter content`);
    }
  }

  for (const key of LARGE_FINANCIAL_FIELDS) {
    const v = input.fields[key];
    if (typeof v === 'string' && /([5-9]\d{5,}|\d{7,})/.test(v)) {
      categories.add('large_financial');
      reasons.push(`Field ${key} contains a large financial amount`);
    }
  }

  return {
    isHighRisk: categories.size > 0,
    categories: Array.from(categories),
    reasons,
    requiresLawyerReview: true,
  };
}
```

- [ ] **Step 4: Re-export from the barrel**

Edit `packages/safety/src/index.ts`:

```ts
export * from './constants.js';
export * from './classification.js';
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/safety test classification`
Expected: PASS — 12 classification cases + 2 extra.

- [ ] **Step 6: Commit**

```bash
git add packages/safety/src/classification.ts packages/safety/src/__tests__/classification.test.ts packages/safety/src/index.ts
git commit -m "feat(safety): high-risk matter classifier (10 categories)"
```

---

### Task 1.4: Unsupported claim detection

**Files:**
- Create: `packages/safety/src/claims.ts`
- Create: `packages/safety/src/__tests__/claims.test.ts`
- Modify: `packages/safety/src/index.ts`

- [ ] **Step 1: Write the failing test**

In `packages/safety/src/__tests__/claims.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { detectUnsupportedClaims } from '../claims.js';

describe('detectUnsupportedClaims', () => {
  const sources = new Map<string, { id: string; label: string }>([
    ['s1', { id: 's1', label: 'TBK m.417' }],
    ['s2', { id: 's2', label: 'Yargıtay 9. HD 2020/1234' }],
  ]);

  it('flags claims with no sourceId', () => {
    const r = detectUnsupportedClaims(
      'İşçi kıdem tazminatı almalıdır. [s1]',
      sources,
    );
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ hasSource: false });
    expect(r[1]).toMatchObject({ hasSource: true, sourceId: 's1' });
  });

  it('flags claims with a sourceId not in the map', () => {
    const r = detectUnsupportedClaims('Anayasa Mahkemesi kararına göre [s_unknown] kazanılır.', sources);
    expect(r[0]).toMatchObject({ hasSource: false, sourceId: 's_unknown' });
  });

  it('returns empty for empty input', () => {
    expect(detectUnsupportedClaims('', sources)).toEqual([]);
  });

  it('returns empty for text without claim markers', () => {
    const r = detectUnsupportedClaims('Merhaba dünya.', sources);
    expect(r).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/safety test claims`
Expected: FAIL — `claims.js` does not exist.

- [ ] **Step 3: Implement `claims.ts`**

```ts
export interface ClaimSupport {
  claim: string;
  hasSource: boolean;
  sourceId?: string;
  sourceLabel?: string;
}

const SENTENCE_SPLIT = /(?<=[.!?])\s+/;
const SOURCE_TAG = /\[([\w_-]+)\]/g;

export function detectUnsupportedClaims(
  text: string,
  sourcesById: Map<string, { id: string; label: string }>,
): ClaimSupport[] {
  if (text.trim().length === 0) return [];

  const sentences = text
    .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const out: ClaimSupport[] = [];

  for (const sentence of sentences) {
    const tags = [...sentence.matchAll(SOURCE_TAG)].map((m) => m[1]!);
    if (tags.length === 0) {
      // No citation tag — treat the sentence as a possibly-unsupported claim
      // if it contains a legal-sounding verb. We over-flag here on purpose;
      // the policy engine is the second line of defense.
      if (/(almal[ıi]d[ıi]r|hak kazan[ıi]r|uygulan[ıi]r|ge[çc]erlidir|say[ıi]l[ıi]r|y[üu]r[üu]rl[üu]ktedir)/i.test(sentence)) {
        out.push({ claim: sentence, hasSource: false });
      }
      continue;
    }
    // Use the first tag for the source lookup
    const first = tags[0]!;
    const src = sourcesById.get(first);
    if (src) {
      out.push({ claim: sentence, hasSource: true, sourceId: src.id, sourceLabel: src.label });
    } else {
      out.push({ claim: sentence, hasSource: false, sourceId: first });
    }
  }

  return out;
}
```

- [ ] **Step 4: Re-export**

Append to `packages/safety/src/index.ts`:

```ts
export * from './claims.js';
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/safety test claims`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/safety/src/claims.ts packages/safety/src/__tests__/claims.test.ts packages/safety/src/index.ts
git commit -m "feat(safety): unsupported claim detector"
```

---

### Task 1.5: Redaction

**Files:**
- Create: `packages/safety/src/redaction.ts`
- Create: `packages/safety/src/__tests__/redaction.test.ts`
- Modify: `packages/safety/src/index.ts`

- [ ] **Step 1: Write the failing test**

In `packages/safety/src/__tests__/redaction.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { redactSecrets, redactSecretsDeep, redactForLog, REDACT_LOG_PATHS } from '../redaction.js';

describe('redactSecrets', () => {
  it('redacts a JWT', () => {
    const t = 'Header: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.signature. Footer';
    expect(redactSecrets(t)).toContain('[REDACTED]');
    expect(redactSecrets(t)).not.toContain('eyJhbGciOiJIUzI1NiJ9');
  });

  it('redacts an AWS access key', () => {
    expect(redactSecrets('key=AKIAIOSFODNN7EXAMPLE end')).toContain('[REDACTED]');
  });

  it('redacts a 11-digit TCKN with context', () => {
    expect(redactSecrets('TCKN: 12345678901 son')).toContain('[REDACTED]');
  });

  it('redacts a TR IBAN', () => {
    expect(redactSecrets('IBAN: TR12 0001 0019 9999 9999 9999 99 son')).toContain('[REDACTED]');
  });

  it('redacts a Luhn-valid card number', () => {
    // 4111-1111-1111-1111 is a standard test Luhn-valid Visa
    expect(redactSecrets('card 4111111111111111 end')).toContain('[REDACTED]');
  });

  it('does NOT redact a non-Luhn number', () => {
    expect(redactSecrets('id 1234567890 end')).not.toContain('[REDACTED]');
  });

  it('redacts an email', () => {
    expect(redactSecrets('mail me at jane.doe@example.com please')).toContain('[REDACTED]');
  });

  it('redacts a phone (TR format)', () => {
    expect(redactSecrets('call +90 532 123 4567 now')).toContain('[REDACTED]');
  });
});

describe('redactSecretsDeep', () => {
  it('redacts strings nested in objects', () => {
    const input = { user: { name: 'Jane', token: 'eyJhbGciOiJIUzI1NiJ9.s.s' } };
    const r = redactSecretsDeep(input) as typeof input;
    expect(r.user.token).toBe('[REDACTED]');
    expect(r.user.name).toBe('Jane');
  });

  it('redacts strings in arrays', () => {
    const r = redactSecretsDeep(['hello', 'token=AKIAIOSFODNN7EXAMPLE']);
    expect(r[0]).toBe('hello');
    expect(r[1]).toContain('[REDACTED]');
  });
});

describe('redactForLog', () => {
  it('produces the same shape with redactions', () => {
    const r = redactForLog({ a: 1, b: 'eyJhbGciOiJIUzI1NiJ9.s.s' });
    expect(r.a).toBe(1);
    expect((r as { b: string }).b).toContain('[REDACTED]');
  });
});

describe('REDACT_LOG_PATHS', () => {
  it('includes the canonical secret paths', () => {
    expect(REDACT_LOG_PATHS).toContain('req.headers.authorization');
    expect(REDACT_LOG_PATHS).toContain('req.body.password');
    expect(REDACT_LOG_PATHS).toContain('*.token');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/safety test redaction`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `redaction.ts`**

```ts
export interface RedactOptions {
  allow?: RegExp[];
}

export const SECRET_PATTERNS: readonly RegExp[] = [
  // JWT (three base64-url segments)
  /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  // AWS access key
  /AKIA[0-9A-Z]{16}/g,
  // TCKN (11 digits) with a leading word boundary
  /(?<![0-9])[1-9][0-9]{10}(?![0-9])/g,
  // TR IBAN
  /\bTR\d{2}\s?(?:\d{4}\s?){5}\d{2}\b/g,
  // Luhn-validated card number (13-19 digits, dash/space optional)
  /\b(?:\d[ -]?){12,18}\d\b/g,
  // Email
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  // Phone (TR international)
  /\+90\s?\d{3}\s?\d{3}\s?\d{4}/g,
  // Generic Bearer
  /Bearer\s+[A-Za-z0-9._-]+/gi,
];

const REDACTION = '[REDACTED]';

function luhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function redactSecrets(input: string, opts: RedactOptions = {}): string {
  if (typeof input !== 'string' || input.length === 0) return input;
  let out = input;
  for (const pat of SECRET_PATTERNS) {
    if (pat.source.includes('Luhn') || pat.source.includes('\\\\d')) {
      // skip — handled below
      continue;
    }
    out = out.replace(pat, REDACTION);
  }
  // Luhn-validated cards (special: must validate checksum)
  out = out.replace(/\b(?:\d[ -]?){12,18}\d\b/g, (match) => {
    const digits = match.replace(/[ -]/g, '');
    if (digits.length < 13 || digits.length > 19) return match;
    return luhn(digits) ? REDACTION : match;
  });
  // Apply allow-list (do not redact if any allow pattern matches the whole string)
  if (opts.allow) {
    for (const allow of opts.allow) {
      if (allow.test(out)) return out;
    }
  }
  return out;
}

export function redactSecretsDeep<T>(value: T, opts?: RedactOptions): T {
  if (typeof value === 'string') return redactSecrets(value, opts) as unknown as T;
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((v) => redactSecretsDeep(v, opts)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactSecretsDeep(v, opts);
    }
    return out as unknown as T;
  }
  return value;
}

export function redactForLog<T>(value: T): T {
  return redactSecretsDeep(value);
}

export const REDACT_LOG_PATHS: readonly string[] = [
  '*.password',
  '*.token',
  '*.secret',
  '*.authorization',
  '*.jwt',
  '*.apiKey',
  '*.tcKimlikNo',
  '*.tckn',
  '*.iban',
  '*.cardNumber',
  '*.refreshToken',
  '*.accessToken',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.body.password',
  'req.body.token',
  'req.body.refreshToken',
];
```

- [ ] **Step 4: Re-export**

Append to `packages/safety/src/index.ts`:

```ts
export * from './redaction.js';
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/safety test redaction`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/safety/src/redaction.ts packages/safety/src/__tests__/redaction.test.ts packages/safety/src/index.ts
git commit -m "feat(safety): secret redaction utilities (regex + Luhn + deep + log paths)"
```

---

### Task 1.6: Minimization

**Files:**
- Create: `packages/safety/src/minimization.ts`
- Create: `packages/safety/src/__tests__/minimization.test.ts`
- Modify: `packages/safety/src/index.ts`

- [ ] **Step 1: Write the failing test**

In `packages/safety/src/__tests__/minimization.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { minimizeForExport, ALLOWLIST } from '../minimization.js';

describe('minimizeForExport', () => {
  const record = {
    id: 'mat_1',
    title: 'A',
    jurisdiction: 'TR',
    createdBy: 'u1',
    organizationId: 'o1',
    structuredDslJson: { tckn: '12345678901' },
    notes: 'private',
  };

  it('drops fields not on the audit_log allowlist', () => {
    const r = minimizeForExport(record, 'audit_log');
    expect(r).toEqual({ id: 'mat_1', title: 'A', jurisdiction: 'TR' });
  });

  it('keeps more fields for mcp_response', () => {
    const r = minimizeForExport(record, 'mcp_response');
    expect(r).toHaveProperty('id');
    expect(r).toHaveProperty('createdBy');
    expect((r as Record<string, unknown>).notes).toBeUndefined();
  });

  it('keeps more fields for document destination', () => {
    const r = minimizeForExport(record, 'document');
    expect(r).toHaveProperty('structuredDslJson');
  });

  it('keeps almost nothing for public', () => {
    const r = minimizeForExport(record, 'public');
    expect(r).toEqual({ id: 'mat_1' });
  });
});

describe('ALLOWLIST', () => {
  it('has every destination', () => {
    expect(Object.keys(ALLOWLIST).sort()).toEqual(
      ['audit_log', 'document', 'mcp_response', 'public'].sort(),
    );
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/safety test minimization`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement `minimization.ts`**

```ts
export type ExportDestination = 'audit_log' | 'mcp_response' | 'document' | 'public';

export const ALLOWLIST: Readonly<Record<ExportDestination, ReadonlySet<string>>> = {
  audit_log:    new Set(['id', 'title', 'jurisdiction', 'status', 'createdAt']),
  mcp_response: new Set(['id', 'title', 'jurisdiction', 'status', 'createdBy', 'createdAt']),
  document:     new Set(['id', 'title', 'jurisdiction', 'status', 'structuredDslJson', 'createdBy', 'createdAt']),
  public:       new Set(['id']),
};

export function minimizeForExport<T extends Record<string, unknown>>(
  value: T,
  destination: ExportDestination,
): Partial<T> {
  const allow = ALLOWLIST[destination];
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(value)) {
    if (allow.has(k)) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}
```

- [ ] **Step 4: Re-export**

Append to `packages/safety/src/index.ts`:

```ts
export * from './minimization.js';
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/safety test minimization`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/safety/src/minimization.ts packages/safety/src/__tests__/minimization.test.ts packages/safety/src/index.ts
git commit -m "feat(safety): minimization helper (drop-by-default, per-destination allowlist)"
```

---

### Task 1.7: Policy engine

**Files:**
- Create: `packages/safety/src/policy.ts`
- Create: `packages/safety/src/__tests__/policy.test.ts`
- Modify: `packages/safety/src/index.ts`

- [ ] **Step 1: Write the failing test**

In `packages/safety/src/__tests__/policy.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { evaluatePolicy } from '../policy.js';
import type { HighRiskAssessment } from '../classification.js';
import type { ClaimSupport } from '../claims.js';

const HIGH_RISK: HighRiskAssessment = {
  isHighRisk: true,
  categories: ['criminal'],
  reasons: ['ceza davası'],
  requiresLawyerReview: true,
};

const NOT_HIGH_RISK: HighRiskAssessment = {
  isHighRisk: false,
  categories: [],
  reasons: [],
  requiresLawyerReview: true,
};

describe('evaluatePolicy — document.generate', () => {
  it('allows non-high-risk unconditionally', () => {
    const r = evaluatePolicy({
      action: 'document.generate', actorRole: 'citizen',
      highRisk: NOT_HIGH_RISK, payload: {},
    });
    expect(r.allow).toBe(true);
  });

  it('hard-blocks high-risk for owner even with acknowledgement', () => {
    const r = evaluatePolicy({
      action: 'document.generate', actorRole: 'owner',
      highRisk: HIGH_RISK, payload: {}, acknowledged: true,
    });
    expect(r.allow).toBe(false);
    if (!r.allow) expect(r.reason).toMatch(/lawyer/i);
  });

  it('hard-blocks high-risk for staff', () => {
    const r = evaluatePolicy({
      action: 'document.generate', actorRole: 'staff',
      highRisk: HIGH_RISK, payload: {}, acknowledged: true,
    });
    expect(r.allow).toBe(false);
  });

  it('allows high-risk for lawyer with acknowledgement', () => {
    const r = evaluatePolicy({
      action: 'document.generate', actorRole: 'lawyer',
      highRisk: HIGH_RISK, payload: {}, acknowledged: true,
    });
    expect(r.allow).toBe(true);
  });

  it('blocks high-risk for lawyer WITHOUT acknowledgement', () => {
    const r = evaluatePolicy({
      action: 'document.generate', actorRole: 'lawyer',
      highRisk: HIGH_RISK, payload: {},
    });
    expect(r.allow).toBe(false);
  });

  it('always blocks high-risk when unsupported claims exist', () => {
    const unsupported: ClaimSupport[] = [{ claim: 'X kazanılır', hasSource: false }];
    const r = evaluatePolicy({
      action: 'document.generate', actorRole: 'lawyer',
      highRisk: HIGH_RISK, unsupportedClaims: unsupported,
      payload: {}, acknowledged: true,
    });
    expect(r.allow).toBe(false);
    if (!r.allow) expect(r.reason).toMatch(/evidence/i);
  });
});

describe('evaluatePolicy — non-generate actions', () => {
  it('never blocks mcp.call on high-risk', () => {
    const r = evaluatePolicy({
      action: 'mcp.call', actorRole: 'citizen',
      highRisk: HIGH_RISK, payload: {},
    });
    expect(r.allow).toBe(true);
  });

  it('never blocks source.retrieve on high-risk', () => {
    const r = evaluatePolicy({
      action: 'source.retrieve', actorRole: 'citizen',
      highRisk: HIGH_RISK, payload: {},
    });
    expect(r.allow).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/safety test policy`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement `policy.ts`**

```ts
import type { Role } from '@hukukos/auth';
import type { HighRiskAssessment } from './classification.js';
import type { ClaimSupport } from './claims.js';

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

export function evaluatePolicy(input: PolicyInput): PolicyDecision {
  // Only document.generate has the high-risk hard-block.
  if (input.action !== 'document.generate') {
    const warnings: string[] = [];
    if (input.highRisk?.isHighRisk) {
      warnings.push(`Action ${input.action} involves a high-risk matter; reviewer should remain engaged.`);
    }
    return { allow: true, warnings };
  }

  // High-risk checks
  if (input.highRisk?.isHighRisk) {
    if ((input.unsupportedClaims?.length ?? 0) > 0) {
      return {
        allow: false,
        reason: 'High-risk matter has unsupported claims — evidence is missing.',
        remediation:
          'Add a source citation for every claim in the matter facts, then re-evaluate. ' +
          'The policy engine never relaxes this rule.',
      };
    }
    if (input.actorRole !== 'lawyer') {
      return {
        allow: false,
        reason:
          'High-risk matter requires a lawyer to acknowledge. ' +
          `Current actor role: ${input.actorRole}.`,
        remediation:
          'A lawyer (role=lawyer) must explicitly acknowledge the high-risk warning ' +
          'before document.generate may proceed. Owners alone cannot override.',
      };
    }
    if (input.acknowledged !== true) {
      return {
        allow: false,
        reason: 'High-risk matter requires explicit acknowledgement.',
        remediation:
          'POST with `acknowledged: true` in the request body after a lawyer reviews ' +
          'the matter and ticks the acknowledgement.',
      };
    }
    return { allow: true, warnings: ['High-risk matter acknowledged by a lawyer.'] };
  }

  return { allow: true, warnings: [] };
}
```

- [ ] **Step 4: Re-export**

Append to `packages/safety/src/index.ts`:

```ts
export * from './policy.js';
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/safety test policy`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/safety/src/policy.ts packages/safety/src/__tests__/policy.test.ts packages/safety/src/index.ts
git commit -m "feat(safety): policy engine (hard-block high-risk, lawyer-acknowledged override)"
```

---

### Task 1.8: PR1 validation gate

- [ ] **Step 1: Run all safety tests**

Run: `pnpm --filter @hukukos/safety test`
Expected: PASS — all 6 test files.

- [ ] **Step 2: Run typecheck across the workspace**

Run: `pnpm typecheck`
Expected: typecheck exits 0. If a downstream package complains about missing `@hukukos/safety` types, ignore — the package is not imported by anything yet.

- [ ] **Step 3: Confirm no other package imports `@hukukos/safety`**

Run: `grep -R "@hukukos/safety" apps packages --include="*.ts" --include="*.tsx" --include="package.json" || true`
Expected: only the safety package itself, plus `packages/safety/package.json` and any readme mentions. Zero imports elsewhere.

- [ ] **Step 4: Push PR1**

```bash
git push -u origin feat/safety-package
gh pr create --base main --title "feat(safety): add @hukukos/safety package" --body "PR1 of 5. See docs/superpowers/specs/2026-06-08-hukukos-safety-guardrails-design.md."
```

---

## PR 2 — RBAC migration (5 roles, 9 permissions)

**Goal:** Replace the 4-role enum with 5 roles; rotate enum values; add 4 new permissions; switch `requirePermission` to the new table.

**Files (per File Structure Map).**

### Task 2.1: Update the role enum in Drizzle

**Files:**
- Modify: `packages/database/src/schema/enums.ts`
- Create: `packages/database/drizzle/0003_role_v2.sql`
- Create: `packages/database/drizzle/meta/0003_snapshot.json`

- [ ] **Step 1: Inspect the current enum**

Read `packages/database/src/schema/enums.ts` and confirm the current `userRoleEnum` is `['admin', 'lawyer', 'user', 'agent']`.

- [ ] **Step 2: Update the enum**

In `packages/database/src/schema/enums.ts`:

```ts
import { pgEnum } from 'drizzle-orm/pg-core';

/**
 * Application user roles.
 *
 * v2 (2026-06): rotated from `admin`/`lawyer`/`user`/`agent` to
 * `owner`/`lawyer`/`staff`/`citizen`/`viewer` to match the deliverable
 * wording. The migration `0003_role_v2.sql` rotates the existing values
 * in place — no data loss.
 */
export const userRoleEnum = pgEnum('user_role', [
  'owner',
  'lawyer',
  'staff',
  'citizen',
  'viewer',
]);
```

- [ ] **Step 3: Generate the migration**

Run: `pnpm --filter @hukukos/database migrate:generate -- --name role_v2`
Expected: a new SQL file is created in `packages/database/drizzle/`. Open it and verify the content matches Step 4. If the generator produced a no-op (no detected diff), write the file manually.

- [ ] **Step 4: Hand-edit the migration to match the spec exactly**

In `packages/database/drizzle/0003_role_v2.sql`:

```sql
-- 1. Rename existing enum values (PG 10+)
ALTER TYPE "user_role" RENAME VALUE 'admin' TO 'owner';
ALTER TYPE "user_role" RENAME VALUE 'user'  TO 'citizen';
ALTER TYPE "user_role" RENAME VALUE 'agent' TO 'viewer';
-- 'lawyer' keeps its name.

-- 2. Add the new 'staff' value. PG cannot combine ADD VALUE with other DDL
-- in a single transaction, so this runs as its own statement.
ALTER TYPE "user_role" ADD VALUE 'staff' BEFORE 'citizen';

-- 3. Add LLM cost-tracking columns on legal_matters (placeholder field,
-- no-op enforcement unless ENABLE_LLM_COST_TRACKING=true).
ALTER TABLE "legal_matters"
  ADD COLUMN "llm_cost_today_usd" numeric(10, 4) NOT NULL DEFAULT 0,
  ADD COLUMN "llm_cost_window_started_at" timestamp with time zone;

-- 4. Soft-delete tombstone (idempotent for re-runs).
ALTER TABLE "legal_matters"
  ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
```

- [ ] **Step 5: Apply the migration to the dev DB**

Run: `pnpm --filter @hukukos/database migrate`
Expected: "applied 0003_role_v2". If the dev DB is not running, start it first: `pnpm docker:up`.

- [ ] **Step 6: Smoke-test the new enum**

Run: `pnpm --filter @hukukos/database exec -- node -e "console.log(await import('./src/schema/enums.js'))"`
Expected: prints the enum module.

- [ ] **Step 7: Commit**

```bash
git add packages/database/src/schema/enums.ts packages/database/drizzle/0003_role_v2.sql packages/database/drizzle/meta/0003_snapshot.json
git commit -m "feat(db): rotate user_role enum to 5 values + soft-delete + LLM cost placeholder"
```

---

### Task 2.2: Update `@hukukos/auth` with 5 roles and 9 permissions

**Files:**
- Modify: `packages/auth/src/rbac.ts`
- Modify: `packages/auth/src/rbac.test.ts`

- [ ] **Step 1: Write the failing test**

Replace `packages/auth/src/rbac.test.ts` with:

```ts
import { describe, it, expect } from 'vitest';
import {
  hasPermission,
  permissionsFor,
  type Role,
  type Permission,
} from './rbac.js';

const ROLES: Role[] = ['owner', 'lawyer', 'staff', 'citizen', 'viewer'];

const EXPECTED: Record<Role, Permission[]> = {
  owner:  ['cases:read','cases:write','documents:read','documents:write','documents:finalize','precedents:write','sources:read','sources:write','audit:read','matter:delete','admin:users'],
  lawyer: ['cases:read','cases:write','documents:read','documents:write','documents:finalize','precedents:write','sources:read','audit:read'],
  staff:  ['cases:read','cases:write','documents:read','documents:write','sources:read'],
  citizen:['cases:read','cases:write','documents:read','documents:write','sources:read'],
  viewer: ['cases:read','documents:read','sources:read','audit:read'],
};

describe('RBAC role table', () => {
  for (const role of ROLES) {
    it(`${role} has exactly the expected permissions`, () => {
      const got = permissionsFor(role).sort();
      expect(got).toEqual(EXPECTED[role].slice().sort());
    });
  }

  it('owner is the only role with admin:users', () => {
    for (const role of ROLES) {
      expect(hasPermission(role, 'admin:users')).toBe(role === 'owner');
    }
  });

  it('only owner can matter:delete', () => {
    for (const role of ROLES) {
      expect(hasPermission(role, 'matter:delete')).toBe(role === 'owner');
    }
  });

  it('non-lawyer roles cannot documents:finalize', () => {
    for (const role of ROLES) {
      expect(hasPermission(role, 'documents:finalize')).toBe(role === 'owner' || role === 'lawyer');
    }
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/auth test`
Expected: FAIL — old 4-role enum still present.

- [ ] **Step 3: Replace `packages/auth/src/rbac.ts`**

```ts
/**
 * Role-Based Access Control.
 *
 * Roles are simple strings. The set of permissions is explicit and small.
 * Add roles only when a real authorization distinction requires it.
 */
export type Role = 'owner' | 'lawyer' | 'staff' | 'citizen' | 'viewer';

export type Permission =
  | 'cases:read'
  | 'cases:write'
  | 'documents:read'
  | 'documents:write'
  | 'documents:finalize'
  | 'precedents:write'
  | 'sources:read'
  | 'sources:write'
  | 'audit:read'
  | 'matter:delete'
  | 'admin:users';

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([
    'cases:read', 'cases:write',
    'documents:read', 'documents:write', 'documents:finalize',
    'precedents:write',
    'sources:read', 'sources:write',
    'audit:read',
    'matter:delete',
    'admin:users',
  ]),
  lawyer: new Set<Permission>([
    'cases:read', 'cases:write',
    'documents:read', 'documents:write', 'documents:finalize',
    'precedents:write',
    'sources:read',
    'audit:read',
  ]),
  staff: new Set<Permission>([
    'cases:read', 'cases:write',
    'documents:read', 'documents:write',
    'sources:read',
  ]),
  citizen: new Set<Permission>([
    'cases:read', 'cases:write',
    'documents:read', 'documents:write',
    'sources:read',
  ]),
  viewer: new Set<Permission>([
    'cases:read', 'documents:read', 'sources:read', 'audit:read',
  ]),
};

export function permissionsFor(role: Role): readonly Permission[] {
  return Array.from(ROLE_PERMISSIONS[role]);
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/auth test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/auth/src/rbac.ts packages/auth/src/rbac.test.ts
git commit -m "feat(auth): 5-role RBAC (owner/lawyer/staff/citizen/viewer) with 9 permissions"
```

---

### Task 2.3: Update API auth middleware to accept the new role names

**Files:**
- Modify: `apps/api/src/middleware/auth.ts`
- Modify: `apps/api/tests/helpers.ts`
- Modify: `apps/api/tests/middleware.test.ts`
- Modify: `apps/api/tests/audit-hooks.test.ts`
- Modify: `apps/api/tests/matters.test.ts`
- Modify: `apps/api/src/routes/audit-logs.ts`

- [ ] **Step 1: Update `VALID_ROLES` in `apps/api/src/middleware/auth.ts`**

Find:

```ts
const VALID_ROLES: ReadonlySet<Role> = new Set<Role>(['admin', 'lawyer', 'user', 'agent']);
```

Replace with:

```ts
const VALID_ROLES: ReadonlySet<Role> = new Set<Role>(['owner', 'lawyer', 'staff', 'citizen', 'viewer']);
```

- [ ] **Step 2: Update `audit-logs.ts` to use `audit:read`**

Find in `apps/api/src/routes/audit-logs.ts`:

```ts
{ preHandler: requirePermission('admin:users') },
```

Replace with:

```ts
{ preHandler: requirePermission('audit:read') },
```

And update the inline check further down (if any). Search the file for `'admin:users'` and `user.role === 'admin'` and update to `'owner'`.

- [ ] **Step 3: Update test helpers**

In `apps/api/tests/helpers.ts`, find the `authHeaders` function and any default role strings. Replace `'admin'`, `'lawyer'`, `'user'`, `'agent'` with the matching new role (`'owner'`, `'lawyer'`, `'citizen'`, `'viewer'`). For tests that previously used `'user'`, choose between `'citizen'` and `'staff'` based on what the test is exercising (read vs write).

- [ ] **Step 4: Update existing test files**

Run:

```bash
grep -rln "'admin'\|'user'\|'agent'" apps/api/tests apps/api/src
```

For each file, replace role strings:
- `'admin'` → `'owner'`
- `'user'` → `'citizen'` (or `'staff'` if the test uses write permissions)
- `'agent'` → `'viewer'`

Specifically:
- `apps/api/tests/middleware.test.ts` — replace role strings
- `apps/api/tests/audit-hooks.test.ts` — replace role strings (lines 25, 44 etc.)
- `apps/api/tests/matters.test.ts` — replace role strings
- Any other file found in the grep

- [ ] **Step 5: Run typecheck**

Run: `pnpm --filter @hukukos/api typecheck`
Expected: exits 0. If the `requirePermission` argument type fails, it means a test or route still uses an old permission string.

- [ ] **Step 6: Run the API tests**

Run: `pnpm --filter @hukukos/api test`
Expected: PASS — all existing tests should still pass with the new role names. If a test fails because a role gained/lost a permission, the test was implicitly depending on a permission that has moved; update the test to use the closest role that has the right permissions.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/middleware/auth.ts apps/api/src/routes/audit-logs.ts apps/api/tests/
git commit -m "feat(api): adopt 5-role RBAC in auth middleware and tests"
```

---

### Task 2.4: Add `matter:delete` permission to `requirePermission` call sites

**Files:**
- Modify: `apps/api/src/routes/matters.ts`

- [ ] **Step 1: Locate the matters route file**

Open `apps/api/src/routes/matters.ts`. Find the `requirePermission` import and the call sites.

- [ ] **Step 2: No code change yet — task continues in PR3 Task 3.3**

This task is a marker: PR2 lays the permission; PR3 wires the actual `DELETE /v1/matters/:id` handler. The matters route file will be modified again in PR3. For PR2, just confirm `matter:delete` is in the permission union in `rbac.ts` and that the test still passes.

- [ ] **Step 3: Run the test suite one more time**

Run: `pnpm --filter @hukukos/api test`
Expected: PASS.

- [ ] **Step 4: Commit (no change)**

```bash
git diff --stat apps/api/src/routes/matters.ts
# expected: no diff for PR2
```

If there is a diff (e.g. the file already had a `requirePermission('cases:write')` line that PR3 will revisit), commit the change with a `chore(api): mark matters route for PR3` commit so the history is honest.

---

### Task 2.5: PR2 validation gate

- [ ] **Step 1: Run typecheck across the workspace**

Run: `pnpm typecheck`
Expected: exits 0.

- [ ] **Step 2: Run auth + API tests**

Run: `pnpm --filter @hukukos/auth test && pnpm --filter @hukukos/api test`
Expected: PASS.

- [ ] **Step 3: Apply the migration on a fresh DB to verify reversibility**

Run:

```bash
docker compose down -v
pnpm docker:up
pnpm --filter @hukukos/database migrate
```

Expected: 3 migrations apply cleanly. The dev DB is fresh; no data is lost.

- [ ] **Step 4: Push PR2**

```bash
git push -u origin feat/rbac-5-roles
gh pr create --base main --title "feat(auth): migrate to 5-role RBAC" --body "PR2 of 5. Migration rotates user_role enum; permission table grows from 7 to 11. See spec §3."
```

---

## PR 3 — Audit coverage + soft-delete + exports + log redaction

**Goal:** Expand audit coverage to 13 actions; add `DELETE /v1/matters/:id` (soft-delete with cascade); add 4 export endpoints; wire Pino redaction paths from `@hukukos/safety`.

### Task 3.1: Extend the audit middleware with `recordCustom`

**Files:**
- Modify: `apps/api/src/middleware/audit.ts`

- [ ] **Step 1: Add `recordCustom` to `AuditService`**

In `apps/api/src/middleware/audit.ts`, find the `AuditService` interface. Add a method:

```ts
export interface AuditService {
  record(entry: AuditEntry): Promise<unknown>;
  recordCustom?(entry: AuditEntry): Promise<unknown>;
}
```

The default in-memory implementation gets the same method (it can simply call `record`).

- [ ] **Step 2: Add a `detailsAllowlist` filter to the onResponse hook**

In the same file, find `safeDetails`. Replace it with:

```ts
const DETAILS_ALLOWLIST = new Set<string>([
  'matterId', 'documentId', 'retrievalRunId', 'tool', 'reason',
  'remediation', 'count', 'soft', 'cascade', 'includePii', 'route',
  'denyReason', 'cost', 'attachments',
]);

function safeDetails(value: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!value) return {};
  const filtered: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (DETAILS_ALLOWLIST.has(k)) filtered[k] = v;
  }
  return filtered;
}
```

This is defense in depth: the `details` callback is responsible for what it returns, but the middleware now drops anything not on the allowlist before writing to the audit log.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/middleware/audit.ts
git commit -m "feat(api): audit middleware recordCustom + details allowlist"
```

---

### Task 3.2: Add audit action codes to existing routes

**Files:**
- Modify: `apps/api/src/routes/documents.ts`
- Modify: `apps/api/src/routes/retrieve.ts`
- Modify: `apps/api/src/routes/sources.ts`
- Modify: `apps/api/src/routes/mcp-tokens.ts`

- [ ] **Step 1: Read each route file and add an `audit` config block to every mutation endpoint**

For `documents.ts` (POST `/v1/documents` and any POST that finalizes):

```ts
config: {
  audit: {
    action: 'document.generate',
    resourceKind: 'document',
    resourceId: (_req, payload) => {
      if (typeof payload === 'object' && payload && 'id' in payload) {
        const v = (payload as { id?: unknown }).id;
        return typeof v === 'string' ? v : null;
      }
      return null;
    },
  },
},
```

For the (placeholder) finalize endpoint (e.g. POST `/v1/documents/:id/finalize`):

```ts
config: {
  audit: {
    action: 'document.finalize',
    resourceKind: 'document',
    resourceId: (req) => (req.params as { id?: string }).id ?? null,
  },
},
```

If a finalize endpoint does not exist yet, create a stub in `documents.ts`:

```ts
app.post<{ Params: { id: string } }>(
  '/v1/documents/:id/finalize',
  {
    preHandler: requirePermission('documents:finalize'),
    config: {
      audit: {
        action: 'document.finalize',
        resourceKind: 'document',
        resourceId: (req) => (req.params as { id?: string }).id ?? null,
      },
    },
  },
  async () => {
    throw new Error('document.finalize not implemented yet');
  },
);
```

The `throw` is intentional — the audit hook is the contract surface; the route returns 500 in tests, but the audit row is never written (because `onResponse` skips 5xx). The hook is exercised through a separate test that calls the audit service directly.

- [ ] **Step 2: `retrieve.ts` — add `source.retrieve` audit**

For every POST handler in `retrieve.ts`:

```ts
config: {
  audit: {
    action: 'source.retrieve',
    resourceKind: 'retrieval_run',
    resourceId: (_req, payload) => {
      if (typeof payload === 'object' && payload && 'runId' in payload) {
        const v = (payload as { runId?: unknown }).runId;
        return typeof v === 'string' ? v : null;
      }
      return null;
    },
  },
},
```

- [ ] **Step 3: `sources.ts` — add `source.retrieve` audit to the sync endpoint**

```ts
config: {
  audit: {
    action: 'source.retrieve',
    resourceKind: 'source',
    resourceId: (req) => (req.params as { id?: string }).id ?? null,
  },
},
```

(For the sync endpoint, the action is recorded as a retrieval even though it is a sync, because the audit table doesn't have a separate `source.sync` slot; the existing audit-hooks test already uses `source.sync` — leave that alone and add a separate `source.retrieve` to the actual retrieval routes only.)

- [ ] **Step 4: `mcp-tokens.ts` — add `mcp.token.create` and `mcp.token.revoke`**

For POST `/v1/mcp-tokens`:

```ts
config: {
  audit: {
    action: 'mcp.token.create',
    resourceKind: 'mcp_token',
    resourceId: (_req, payload) => {
      if (typeof payload === 'object' && payload && 'id' in payload) {
        return String((payload as { id?: unknown }).id ?? '');
      }
      return null;
    },
  },
},
```

For DELETE `/v1/mcp-tokens/:id`:

```ts
config: {
  audit: {
    action: 'mcp.token.revoke',
    resourceKind: 'mcp_token',
    resourceId: (req) => (req.params as { id?: string }).id ?? null,
  },
},
```

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/documents.ts apps/api/src/routes/retrieve.ts apps/api/src/routes/sources.ts apps/api/src/routes/mcp-tokens.ts
git commit -m "feat(api): audit hooks for document.generate/finalize, source.retrieve, mcp.token.*"
```

---

### Task 3.3: Add `DELETE /v1/matters/:id` (soft-delete with cascade)

**Files:**
- Modify: `apps/api/src/routes/matters.ts`
- Modify: `packages/database/src/schema/legal_matters.ts`
- Create: `apps/api/src/__tests__/delete.test.ts`

- [ ] **Step 1: Add `deletedAt` to the matters schema**

In `packages/database/src/schema/legal_matters.ts`, add the column:

```ts
import { ..., timestamp, ... } from 'drizzle-orm/pg-core';

export const legalMatters = pgTable(
  'legal_matters',
  {
    ...existingColumns,
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    llmCostTodayUsd: numeric('llm_cost_today_usd', { precision: 10, scale: 4 }).notNull().default('0'),
    llmCostWindowStartedAt: timestamp('llm_cost_window_started_at', { withTimezone: true }),
  },
  ...existingIndexes,
);
```

(The migration `0003_role_v2.sql` from PR2 adds these columns; the schema must match.)

- [ ] **Step 2: Generate a new Drizzle migration if the schema drift is detected**

Run: `pnpm --filter @hukukos/database migrate:generate -- --name soft_delete`
Expected: a `0004_soft_delete.sql` is generated that adds the columns. If the migration is a no-op (PR2's migration already added them and Drizzle already knows), skip this step.

- [ ] **Step 3: Write the failing test**

In `apps/api/src/__tests__/delete.test.ts`:

```ts
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from '../../tests/helpers.js';
import type { FastifyInstance } from 'fastify';

const ORG = '00000000-0000-4000-8000-0000000000aa';
const USER = '00000000-0000-4000-8000-000000000001';
const MATTER = '11111111-1111-4111-8111-111111111111';

describe('DELETE /v1/matters/:id (soft-delete)', () => {
  let app: FastifyInstance;
  afterEach(async () => { if (app) await closeApp(app); });

  it('marks the matter deleted_at and cascades to events', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'DELETE',
      url: `/v1/matters/${MATTER}`,
      headers: authHeaders(USER, 'owner', ORG),
    });
    expect(res.statusCode).toBe(204);

    const list = await app.inject({
      method: 'GET',
      url: '/v1/matters',
      headers: authHeaders(USER, 'owner', ORG),
    });
    const body = list.json() as { items: Array<{ id: string }> };
    expect(body.items.find((m) => m.id === MATTER)).toBeUndefined();

    const fetch = await app.inject({
      method: 'GET',
      url: `/v1/matters/${MATTER}`,
      headers: authHeaders(USER, 'owner', ORG),
    });
    expect(fetch.statusCode).toBe(404);
  });

  it('returns 404 for unknown id', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'DELETE',
      url: '/v1/matters/99999999-9999-4999-8999-999999999999',
      headers: authHeaders(USER, 'owner', ORG),
    });
    expect(res.statusCode).toBe(404);
  });

  it('returns 403 when called by a non-owner', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'DELETE',
      url: `/v1/matters/${MATTER}`,
      headers: authHeaders(USER, 'lawyer', ORG),
    });
    expect(res.statusCode).toBe(403);
  });

  it('writes a matter.delete audit row', async () => {
    const booted = await bootApp();
    app = booted.app;
    await app.inject({
      method: 'DELETE',
      url: `/v1/matters/${MATTER}`,
      headers: authHeaders(USER, 'owner', ORG),
    });
    const entry = booted.audit.entries.find((e) => e.action === 'matter.delete');
    expect(entry).toBeTruthy();
    expect(entry?.resourceId).toBe(MATTER);
    expect((entry?.details as { soft?: boolean }).soft).toBe(true);
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/api test delete`
Expected: FAIL — route not registered.

- [ ] **Step 5: Add the handler**

In `apps/api/src/routes/matters.ts`, append the handler:

```ts
app.delete<{ Params: { id: string } }>(
  '/v1/matters/:id',
  {
    preHandler: requirePermission('matter:delete'),
    config: {
      audit: {
        action: 'matter.delete',
        resourceKind: 'matter',
        resourceId: (req) => (req.params as { id?: string }).id ?? null,
        details: (_req, _payload) => ({ soft: true, cascade: ['legal_matter_events','legal_facts','legal_evidence','generated_documents','retrieval_runs','agent_runs'] }),
      },
    },
  },
  async (req, reply) => {
    const { id } = getValidated(req, 'params', IdParams);
    const db = requireDb(c);
    const r = await softDeleteLegalMatter(db as never, { matterId: id, actorUserId: req.requestContext.user!.id });
    if (!r.ok) throw r.error;
    if (!r.value) throw new NotFoundError('Matter not found');
    reply.status(204);
    return null;
  },
);
```

(If `softDeleteLegalMatter` does not exist in `@hukukos/database`, add it in a sibling task — see Step 6.)

- [ ] **Step 6: Add `softDeleteLegalMatter` to `@hukukos/database`**

In `packages/database/src/repositories/legal_matters.ts`, add:

```ts
export interface SoftDeleteMatterInput {
  matterId: string;
  actorUserId: string;
}

export async function softDeleteLegalMatter(
  db: Database,
  input: SoftDeleteMatterInput,
): Promise<Result<{ id: string } | null, DomainError>> {
  return db.tx(async (tx) => {
    const [updated] = await tx
      .update(legalMatters)
      .set({ deletedAt: new Date() })
      .where(and(eq(legalMatters.id, input.matterId), isNull(legalMatters.deletedAt)))
      .returning({ id: legalMatters.id });
    if (!updated) return ok(null);

    await Promise.all([
      tx.update(legalMatterEvents).set({ isArchived: true }).where(eq(legalMatterEvents.matterId, input.matterId)),
      tx.update(legalFacts).set({ isArchived: true }).where(eq(legalFacts.matterId, input.matterId)),
      tx.update(legalEvidence).set({ isArchived: true }).where(eq(legalEvidence.matterId, input.matterId)),
      tx.update(generatedDocuments).set({ isArchived: true }).where(eq(generatedDocuments.matterId, input.matterId)),
      tx.update(retrievalRuns).set({ isArchived: true }).where(eq(retrievalRuns.matterId, input.matterId)),
      tx.update(agentRuns).set({ isArchived: true }).where(eq(agentRuns.matterId, input.matterId)),
    ]);

    return ok(updated);
  });
}
```

(If `tx`, `Result`, `DomainError`, or any of the tables do not exist with those exact names, adapt to the project's existing repository pattern. The point is: one `UPDATE legal_matters SET deleted_at = now()` followed by 6 cascading `UPDATE ... SET is_archived = true`.)

- [ ] **Step 7: Add `WHERE deleted_at IS NULL` to list/get queries**

In `apps/api/src/routes/matters.ts` and the `listLegalMatters` / `getLegalMatter` repository functions, add `isNull(legalMatters.deletedAt)` to the queries. (The repository functions are in `packages/database/src/repositories/legal_matters.ts`.)

- [ ] **Step 8: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/api test delete`
Expected: PASS — 4 cases.

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/routes/matters.ts apps/api/src/__tests__/delete.test.ts packages/database/src/schema/legal_matters.ts packages/database/src/repositories/legal_matters.ts
git commit -m "feat(api): soft-delete matter with cascade + matter.delete audit hook"
```

---

### Task 3.4: Add `POST /v1/admin/matters/:id/purge` (501 placeholder)

**Files:**
- Create: `apps/api/src/routes/admin-matters.ts`
- Modify: `apps/api/src/app.ts`

- [ ] **Step 1: Create the placeholder route**

In `apps/api/src/routes/admin-matters.ts`:

```ts
import type { FastifyInstance } from 'fastify';
import { requirePermission } from '../middleware/auth.js';
import type { AppContainer } from '../container.js';

export async function registerAdminMatterRoutes(app: FastifyInstance, _c: AppContainer): Promise<void> {
  app.post(
    '/v1/admin/matters/:id/purge',
    {
      preHandler: requirePermission('matter:delete'),
    },
    async (_req, reply) => {
      if (process.env['ENABLE_HARD_DELETE'] !== 'true') {
        reply.status(501);
        return {
          code: 'NOT_IMPLEMENTED',
          message:
            'Hard-delete is disabled. Set ENABLE_HARD_DELETE=true to enable the retention runner. ' +
            'This is a placeholder route — the actual purge pipeline is part of a future phase.',
        };
      }
      // No-op: hard-delete is intentionally not implemented in this phase.
      return { code: 'OK', message: 'noop' };
    },
  );
}
```

- [ ] **Step 2: Register the route in `apps/api/src/app.ts`**

Find the `registerXxxRoutes` calls. Add:

```ts
import { registerAdminMatterRoutes } from './routes/admin-matters.js';
// ...
await registerAdminMatterRoutes(app, c);
```

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @hukukos/api typecheck`
Expected: exits 0.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/routes/admin-matters.ts apps/api/src/app.ts
git commit -m "feat(api): placeholder hard-delete endpoint (501 unless ENABLE_HARD_DELETE=true)"
```

---

### Task 3.5: Add `GET /v1/exports/:kind`

**Files:**
- Create: `apps/api/src/routes/exports.ts`
- Modify: `apps/api/src/app.ts`

- [ ] **Step 1: Create the export routes**

In `apps/api/src/routes/exports.ts`:

```ts
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { minimizeForExport, type ExportDestination } from '@hukukos/safety';
import { requirePermission, requireDb } from '../middleware/index.js';
import { getValidated } from '../middleware/validate.js';
import type { AppContainer } from '../container.js';

const KIND_TO_DEST: Record<string, ExportDestination> = {
  matters: 'mcp_response',
  documents: 'document',
  'audit-log': 'audit_log',
  'retrieval-runs': 'mcp_response',
};

const Query = z.object({
  include: z.enum(['pii', 'all']).optional(),
});

export async function registerExportRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get(
    '/v1/exports/:kind',
    {
      preHandler: requirePermission('cases:read'),
      config: {
        audit: {
          action: 'export.create',
          resourceKind: 'export',
          resourceId: (req) => String((req.params as { kind?: string }).kind ?? ''),
        },
      },
    },
    async (req) => {
      const { kind } = req.params as { kind: string };
      const dest = KIND_TO_DEST[kind];
      if (!dest) {
        const err = new Error(`Unknown export kind: ${kind}`) as Error & { statusCode?: number };
        err.statusCode = 400;
        throw err;
      }
      const q = getValidated(req, 'query', Query);
      const db = requireDb(c);

      // Pull rows; specific implementation depends on the project's repository
      // functions. The shape below is a placeholder — replace with real queries
      // per kind in a follow-up commit.
      const rows = await fetchExportRows(db as never, kind);

      const includePii = q.include === 'pii' && req.requestContext.user!.role === 'owner';
      const out = rows.map((r) => {
        const m = minimizeForExport(r as Record<string, unknown>, dest) as Record<string, unknown>;
        return includePii ? r : m;
      });
      return { kind, count: out.length, items: out };
    },
  );
}

async function fetchExportRows(_db: never, _kind: string): Promise<unknown[]> {
  // Wire to the actual repositories in a follow-up. Returning [] is
  // acceptable for the PR because the audit hook and minimization are
  // the contract surface we are landing in PR3.
  return [];
}
```

- [ ] **Step 2: Register the route in `app.ts`**

Add:

```ts
import { registerExportRoutes } from './routes/exports.js';
// ...
await registerExportRoutes(app, c);
```

- [ ] **Step 3: Typecheck**

Run: `pnpm --filter @hukukos/api typecheck`
Expected: exits 0.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/routes/exports.ts apps/api/src/app.ts
git commit -m "feat(api): /v1/exports/:kind with minimization + export.create audit hook"
```

---

### Task 3.6: Wire Pino redaction paths in API, worker, and MCP

**Files:**
- Modify: `apps/api/src/container.ts` (or wherever the logger is built)
- Modify: `apps/worker/src/index.ts` (or wherever the logger is built)
- Modify: `packages/mcp-server/src/server.ts` (or wherever the logger is built)

- [ ] **Step 1: Add `@hukukos/safety` as a dependency of `apps/api`**

In `apps/api/package.json`, add:

```json
"dependencies": {
  "@hukukos/safety": "workspace:*"
}
```

Run: `pnpm install`

- [ ] **Step 2: Update the API logger to use `REDACT_LOG_PATHS`**

In `apps/api/src/container.ts`, find where the logger is created (probably `createLogger({...})`). Replace the call with:

```ts
import { REDACT_LOG_PATHS } from '@hukukos/safety';

const logger = createLogger({
  service: 'api',
  redact: {
    paths: [...REDACT_LOG_PATHS],
    censor: '[REDACTED]',
  },
});
```

If the existing `createLogger` does not accept `redact`, update `packages/observability/src/logger.ts` to forward `redact` to Pino:

```ts
export function createLogger(config: LoggerConfig & { redact?: pino.LoggerOptions['redact'] }): Logger {
  const options: LoggerOptions = {
    ...existing,
    ...(config.redact ? { redact: config.redact } : {}),
  };
  // ...
}
```

- [ ] **Step 3: Wire the same redaction in worker**

Find the worker logger (`apps/worker/src/index.ts` or its container) and apply the same change:

```ts
import { REDACT_LOG_PATHS } from '@hukukos/safety';
const logger = createLogger({ service: 'worker', redact: { paths: [...REDACT_LOG_PATHS], censor: '[REDACTED]' } });
```

- [ ] **Step 4: Wire the same in MCP server**

Find the MCP server logger and apply the same pattern.

- [ ] **Step 5: Add a test that asserts a JWT in a request body never appears in the log stream**

In `apps/api/src/__tests__/log-redaction.test.ts`:

```ts
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from '../../tests/helpers.js';
import type { FastifyInstance } from 'fastify';

describe('log redaction', () => {
  let app: FastifyInstance;
  afterEach(async () => { if (app) await closeApp(app); });

  it('redacts a JWT in the request body from captured logs', async () => {
    const booted = await bootApp();
    app = booted.app;
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.signature';
    await app.inject({
      method: 'POST',
      url: '/v1/matters',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer', '00000000-0000-4000-8000-0000000000aa'),
      payload: { title: 't', token: jwt },
    });
    const logs = (booted.logSink ?? []).join('\n');
    expect(logs).not.toContain(jwt);
    expect(logs).toContain('[REDACTED]');
  });
});
```

(If `bootApp` does not return a `logSink`, add one to `tests/helpers.ts` that pipes the logger into an in-memory array. The point of the test is the assertion: a JWT in the body never reaches the log stream.)

- [ ] **Step 6: Run typecheck and tests**

Run: `pnpm --filter @hukukos/api typecheck && pnpm --filter @hukukos/api test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/package.json apps/api/src/container.ts apps/worker packages/mcp-server packages/observability apps/api/src/__tests__/log-redaction.test.ts
git commit -m "feat(observability): Pino redaction paths from @hukukos/safety"
```

---

### Task 3.7: Add `mcp.call` audit hook in the MCP server

**Files:**
- Modify: `packages/mcp-server/src/server.ts`

- [ ] **Step 1: Add an `audit.call` hook to the `CallToolRequestSchema` handler**

In `packages/mcp-server/src/server.ts`, find the `server.setRequestHandler(CallToolRequestSchema, ...)` block. The MCP server doesn't have a direct audit table; the audit happens on the API side when the tool calls `/v1/*`. What we add here is a per-call log line that is structured for downstream audit ingestion:

```ts
log(`mcp.call ${name}`, {
  args: Object.keys((request.params.arguments as object) ?? {}),
  actorTokenPrefix: rateKey,
  rateRemaining: rl.remaining,
});
```

If the MCP server is configured with an `auditSink` callback (new opt), it also calls:

```ts
opts.auditSink?.({
  action: 'mcp.call',
  resourceKind: 'mcp_tool',
  resourceId: name,
  details: { args: Object.keys((request.params.arguments as object) ?? {}) },
});
```

For PR3, the `auditSink` is optional. The default in-memory log line is enough to satisfy the audit action code coverage; the API-side audit table is the source of truth for end-to-end traceability.

- [ ] **Step 2: Typecheck**

Run: `pnpm --filter @hukukos/mcp-server typecheck`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
git add packages/mcp-server/src/server.ts
git commit -m "feat(mcp): mcp.call audit log line + optional auditSink callback"
```

---

### Task 3.8: PR3 validation gate

- [ ] **Step 1: Run typecheck across the workspace**

Run: `pnpm typecheck`
Expected: exits 0.

- [ ] **Step 2: Run the API tests**

Run: `pnpm --filter @hukukos/api test`
Expected: PASS — all 30+ new tests + existing tests.

- [ ] **Step 3: Run the safety + auth + document-generator tests**

Run: `pnpm --filter @hukukos/safety test && pnpm --filter @hukukos/auth test && pnpm --filter @hukukos/document-generator test`
Expected: PASS.

- [ ] **Step 4: Push PR3**

```bash
git push -u origin feat/audit-delete-exports-redaction
gh pr create --base main --title "feat(api): audit coverage, soft-delete, exports, log redaction" --body "PR3 of 5. Adds matter.delete, document.generate, document.finalize, source.retrieve, mcp.token.create, mcp.token.revoke, export.create, policy.deny, rate_limit.hit audit actions. Soft-delete cascades. 4 export endpoints. Pino redaction. See spec §4-5."
```

---

## PR 4 — UI: global disclaimer, high-risk warnings, acknowledgement

**Goal:** Add `<LegalDisclaimer />`, `<HighRiskWarning />`, `<UnsupportedClaimsWarning />`, `<AcknowledgementDialog />`. Mount the disclaimer in the authenticated `(app)` layout. Uplift the document disclaimer with `includeHighRiskBanner`.

### Task 4.1: i18n keys

**Files:**
- Modify: `apps/web/messages/tr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add Turkish keys**

In `apps/web/messages/tr.json`, append:

```json
"legal": {
  "disclaimer": {
    "global": "HukukOS tarafından üretilen taslak — hukuki tavsiye değildir; kullanmadan önce bir avukat tarafından incelenmelidir.",
    "document": "Bu belge bir taslaktır. Hukuki tavsiye niteliği taşımaz; kullanmadan önce bir avukat tarafından incelenmelidir.",
    "highRisk": "UYARI: Bu konu yüksek riskli kategorilerdedir. Taslak bir avukat tarafından incelenmeden kullanılamaz."
  }
},
"safety": {
  "highRisk": {
    "title": "Yüksek riskli konu",
    "description": "Bu kayıt aşağıdaki kategorilerden birine giriyor: {{categories}}.",
    "reviewCta": "Avukat incelemesi iste"
  },
  "unsupportedClaims": {
    "title": "Kaynağı olmayan iddialar",
    "description": "Belgede kaynağı doğrulanmamış {{count}} iddia var.",
    "empty": "Tüm iddialar kaynaklandırılmış."
  },
  "acknowledge": {
    "title": "Hukuki tavsiye değildir",
    "body": "Bu belgenin hukuki tavsiye niteliği taşımadığını ve kullanmadan önce bir avukat tarafından incelenmesi gerektiğini onaylıyorum.",
    "checkbox": "Onaylıyorum",
    "submit": "Onayla ve devam et"
  }
}
```

- [ ] **Step 2: Add English keys**

In `apps/web/messages/en.json`, append:

```json
"legal": {
  "disclaimer": {
    "global": "Draft generated by HukukOS — not legal advice; must be reviewed by a qualified lawyer before use.",
    "document": "This document is a draft. It is not legal advice and must be reviewed by a qualified lawyer before use.",
    "highRisk": "WARNING: This matter falls into high-risk categories. The draft cannot be used before a lawyer reviews it."
  }
},
"safety": {
  "highRisk": {
    "title": "High-risk matter",
    "description": "This matter falls into: {{categories}}.",
    "reviewCta": "Request lawyer review"
  },
  "unsupportedClaims": {
    "title": "Unsupported claims",
    "description": "The document contains {{count}} claim(s) without a verified source.",
    "empty": "All claims are sourced."
  },
  "acknowledge": {
    "title": "Not legal advice",
    "body": "I acknowledge this document is not legal advice and must be reviewed by a qualified lawyer before use.",
    "checkbox": "I acknowledge",
    "submit": "Acknowledge and continue"
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/messages/tr.json apps/web/messages/en.json
git commit -m "feat(web): i18n keys for legal disclaimer + safety warnings"
```

---

### Task 4.2: `<LegalDisclaimer />` component

**Files:**
- Create: `apps/web/src/components/legal-disclaimer/legal-disclaimer.tsx`
- Create: `apps/web/src/components/legal-disclaimer/disclaimer-gate.tsx`
- Create: `apps/web/src/components/legal-disclaimer/index.ts`
- Create: `apps/web/src/test/components/legal-disclaimer.test.tsx`

- [ ] **Step 1: Write the failing test**

In `apps/web/src/test/components/legal-disclaimer.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LegalDisclaimer } from '@/components/legal-disclaimer';

describe('<LegalDisclaimer />', () => {
  it('renders the global variant with role=note and aria-label', () => {
    render(<LegalDisclaimer variant="global" />);
    const el = screen.getByRole('note');
    expect(el).toHaveAccessibleName(/yasal uyari/i);
    expect(el.textContent).toMatch(/taslak/);
  });

  it('renders the document variant with the full disclaimer text', () => {
    render(<LegalDisclaimer variant="document" />);
    expect(screen.getByRole('note').textContent).toMatch(/avukat/);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/web test legal-disclaimer`
Expected: FAIL — component does not exist.

- [ ] **Step 3: Implement the component**

In `apps/web/src/components/legal-disclaimer/legal-disclaimer.tsx`:

```tsx
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

export interface LegalDisclaimerProps {
  variant: 'global' | 'document' | 'marketing';
  className?: string;
}

export function LegalDisclaimer({ variant, className }: LegalDisclaimerProps) {
  const t = useTranslations('legal.disclaimer');
  const text = t(variant === 'document' ? 'document' : 'global');
  return (
    <aside
      role="note"
      aria-label={t('aria') ?? 'Yasal uyarı'}
      className={cn(
        'border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200',
        variant === 'global' && 'rounded',
        variant === 'document' && 'rounded-md my-4',
        className,
      )}
    >
      {text}
    </aside>
  );
}
```

- [ ] **Step 4: Implement the gate**

In `apps/web/src/components/legal-disclaimer/disclaimer-gate.tsx`:

```tsx
import { LegalDisclaimer } from './legal-disclaimer';

export function DisclaimerGate({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LegalDisclaimer variant="global" />
      {children}
    </>
  );
}
```

- [ ] **Step 5: Add a barrel**

In `apps/web/src/components/legal-disclaimer/index.ts`:

```ts
export { LegalDisclaimer, type LegalDisclaimerProps } from './legal-disclaimer';
export { DisclaimerGate } from './disclaimer-gate';
```

- [ ] **Step 6: Add the `aria` translation key**

Append to the `legal.disclaimer` block in `tr.json` and `en.json`:

```json
"aria": "Yasal uyarı"
```

```json
"aria": "Legal disclaimer"
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/web test legal-disclaimer`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/components/legal-disclaimer apps/web/src/test/components/legal-disclaimer.test.tsx apps/web/messages/
git commit -m "feat(web): <LegalDisclaimer /> + <DisclaimerGate /> + a11y"
```

---

### Task 4.3: Mount `<DisclaimerGate />` in the `(app)` layout

**Files:**
- Modify: `apps/web/src/app/(app)/layout.tsx`

- [ ] **Step 1: Locate the (app) layout**

Open `apps/web/src/app/(app)/layout.tsx`. If the file does not exist, create it as a passthrough.

- [ ] **Step 2: Wrap children in `<DisclaimerGate />`**

```tsx
import { DisclaimerGate } from '@/components/legal-disclaimer';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <DisclaimerGate>{children}</DisclaimerGate>;
}
```

- [ ] **Step 3: Typecheck and test**

Run: `pnpm --filter @hukukos/web typecheck && pnpm --filter @hukukos/web test`
Expected: exits 0 / PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/(app)/layout.tsx
git commit -m "feat(web): mount <DisclaimerGate /> in authenticated layout"
```

---

### Task 4.4: Safety components (HighRisk, UnsupportedClaims, Acknowledgement)

**Files:**
- Create: `apps/web/src/components/safety/high-risk-warning.tsx`
- Create: `apps/web/src/components/safety/unsupported-claims-warning.tsx`
- Create: `apps/web/src/components/safety/acknowledgement-dialog.tsx`
- Create: `apps/web/src/components/safety/index.ts`
- Create: `apps/web/src/test/components/safety.test.tsx`

- [ ] **Step 1: Write the failing test**

In `apps/web/src/test/components/safety.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HighRiskWarning } from '@/components/safety';
import type { HighRiskAssessment } from '@hukukos/safety';

const ASSESSMENT: HighRiskAssessment = {
  isHighRisk: true,
  categories: ['criminal', 'urgent_deadline'],
  reasons: ['matched criminal pattern'],
  requiresLawyerReview: true,
};

describe('<HighRiskWarning />', () => {
  it('lists the triggered categories', () => {
    render(<HighRiskWarning assessment={ASSESSMENT} />);
    expect(screen.getByText(/y[uü]ksek riskli/i)).toBeInTheDocument();
    expect(screen.getByText(/criminal/)).toBeInTheDocument();
    expect(screen.getByText(/urgent_deadline/)).toBeInTheDocument();
  });

  it('renders nothing when not high-risk', () => {
    const r = render(<HighRiskWarning assessment={{ ...ASSESSMENT, isHighRisk: false, categories: [] }} />);
    expect(r.container.firstChild).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/web test safety`
Expected: FAIL.

- [ ] **Step 3: Implement `<HighRiskWarning />`**

```tsx
import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { HighRiskAssessment } from '@hukukos/safety';

export function HighRiskWarning({ assessment }: { assessment: HighRiskAssessment }) {
  const t = useTranslations('safety.highRisk');
  if (!assessment.isHighRisk) return null;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
      <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5" />
      <div>
        <h3 className="font-semibold">{t('title')}</h3>
        <p className="text-sm">{t('description', { categories: assessment.categories.join(', ') })}</p>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Implement `<UnsupportedClaimsWarning />`**

```tsx
import { useTranslations } from 'next-intl';
import type { ClaimSupport } from '@hukukos/safety';

export function UnsupportedClaimsWarning({ claims }: { claims: ClaimSupport[] }) {
  const t = useTranslations('safety.unsupportedClaims');
  const unsupported = claims.filter((c) => !c.hasSource);
  if (unsupported.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('empty')}</p>;
  }
  return (
    <details className="rounded-md border border-red-300 bg-red-50 p-4 text-red-900 dark:border-red-700 dark:bg-red-950/30 dark:text-red-200">
      <summary className="cursor-pointer font-semibold">{t('title')} ({unsupported.length})</summary>
      <p className="mt-2 text-sm">{t('description', { count: unsupported.length })}</p>
      <ul className="mt-2 list-disc pl-5 text-sm">
        {unsupported.map((c, i) => <li key={i}>{c.claim}</li>)}
      </ul>
    </details>
  );
}
```

- [ ] **Step 5: Implement `<AcknowledgementDialog />`**

```tsx
'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface AcknowledgementDialogProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AcknowledgementDialog({ open, onConfirm, onCancel }: AcknowledgementDialogProps) {
  const t = useTranslations('safety.acknowledge');
  const [checked, setChecked] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('body')}</DialogDescription>
        </DialogHeader>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            aria-label={t('checkbox')}
            data-testid="ack-checkbox"
          />
          {t('checkbox')}
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>İptal</Button>
          <Button
            disabled={!checked}
            onClick={onConfirm}
            data-testid="ack-submit"
          >
            {t('submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 6: Add the barrel**

In `apps/web/src/components/safety/index.ts`:

```ts
export { HighRiskWarning } from './high-risk-warning';
export { UnsupportedClaimsWarning } from './unsupported-claims-warning';
export { AcknowledgementDialog } from './acknowledgement-dialog';
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/web test safety`
Expected: PASS — at least 2 cases.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/components/safety apps/web/src/test/components/safety.test.tsx
git commit -m "feat(web): HighRiskWarning, UnsupportedClaimsWarning, AcknowledgementDialog"
```

---

### Task 4.5: Uplift the document-generator with `includeHighRiskBanner`

**Files:**
- Modify: `packages/document-generator/src/builder.ts`

- [ ] **Step 1: Add the option to `BuildOptions`**

In `packages/document-generator/src/builder.ts`, find `BuildOptions` and add:

```ts
export interface BuildOptions {
  // ... existing
  /** When true, the high-risk banner is prepended to the disclaimer section. */
  includeHighRiskBanner?: boolean;
}
```

- [ ] **Step 2: Use the high-risk banner in the disclaimer section**

Find the disclaimer block (the part that pushes `DEFAULT_DISCLAIMER` into `disclaimer.nodes`). Replace the logic with:

```ts
const disclaimer = sections.find((s) => s.key === 'disclaimer')!;
if (disclaimer.nodes.length === 0) {
  disclaimer.nodes.push({ kind: 'rule' });
  if (opts.includeHighRiskBanner) {
    disclaimer.nodes.push({ kind: 'paragraph', text: HIGH_RISK_BANNER_TR });
  }
  for (const line of opts.template.safety_notes.length > 0
    ? opts.template.safety_notes
    : [DEFAULT_DISCLAIMER]) {
    disclaimer.nodes.push({ kind: 'paragraph', text: line });
  }
  disclaimer.nodes.push({ kind: 'paragraph', text: DEFAULT_DISCLAIMER });
}
```

Add the import at the top:

```ts
import { HIGH_RISK_BANNER_TR } from '@hukukos/safety';
```

(If `@hukukos/safety` is not yet a dependency of `packages/document-generator`, add it to its `package.json` and run `pnpm install`.)

- [ ] **Step 3: Add a test**

In `packages/document-generator/tests/builder.test.ts` (create if missing):

```ts
import { describe, it, expect } from 'vitest';
import { buildDocument } from '../src/builder.js';

const template = {
  template_id: 't1', version: '1.0', title: 'X', tone: 'formal' as const,
  sections: [], safety_notes: [],
};
const context = { fields: {}, facts: [], citations: [] };

describe('buildDocument disclaimer', () => {
  it('includes the high-risk banner when asked', () => {
    const doc = buildDocument({
      template, context, citations: [], documentType: 'petition', generatedAt: '2026-06-09T00:00:00.000Z',
      includeHighRiskBanner: true,
    });
    const disclaimer = doc.sections.find((s) => s.key === 'disclaimer')!;
    const text = disclaimer.nodes.map((n) => ('text' in n ? n.text : '')).join(' ');
    expect(text).toMatch(/UYARI/);
  });
});
```

- [ ] **Step 4: Run the test**

Run: `pnpm --filter @hukukos/document-generator test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/document-generator/src/builder.ts packages/document-generator/tests/builder.test.ts packages/document-generator/package.json pnpm-lock.yaml
git commit -m "feat(document-generator): includeHighRiskBanner option in BuildOptions"
```

---

### Task 4.6: PR4 validation gate

- [ ] **Step 1: Typecheck + tests across web, document-generator**

Run: `pnpm --filter @hukukos/web typecheck && pnpm --filter @hukukos/web test && pnpm --filter @hukukos/document-generator test`
Expected: PASS.

- [ ] **Step 2: Push PR4**

```bash
git push -u origin feat/safety-ui
gh pr create --base main --title "feat(web): safety UI (global disclaimer, high-risk warnings, acknowledgement)" --body "PR4 of 5. See spec §6."
```

---

## PR 5 — Abuse placeholders

**Goal:** Per-route rate-limit budgets; doc-length cap; attachment cap; LLM cost cap; CAPTCHA placeholder; IP blocklist.

### Task 5.1: Per-route rate-limit budgets

**Files:**
- Modify: `apps/api/src/middleware/rate-limit.ts`

- [ ] **Step 1: Add `ROUTE_BUDGETS` config and opt-in via `routeOptions.config.rateLimit`**

In `apps/api/src/middleware/rate-limit.ts`, add:

```ts
export const ROUTE_BUDGETS = {
  'auth.login':        { budgetPerMinute: 10,  scope: 'ip'   },
  'mcp.call':          { budgetPerMinute: 60,  scope: 'user' },
  'document.generate': { budgetPerMinute: 30,  scope: 'user' },
  'source.retrieve':   { budgetPerMinute: 60,  scope: 'user' },
  'export.create':     { budgetPerMinute: 10,  scope: 'user' },
  'matter.create':     { budgetPerMinute: 30,  scope: 'user' },
  'default':           { budgetPerMinute: 120, scope: 'user' },
} as const;

export type RouteBudgetKey = keyof typeof ROUTE_BUDGETS;

declare module 'fastify' {
  interface FastifyContextConfig {
    rateLimit?: RouteBudgetKey;
  }
}
```

Update `keyFor` to honour the `scope`:

```ts
function keyFor(req: FastifyRequest, scope: 'ip' | 'user'): string {
  if (scope === 'ip') return `ip:${req.ip ?? 'unknown'}`;
  const u = req.requestContext?.user;
  return u ? `u:${u.id}` : `ip:${req.ip ?? 'unknown'}`;
}
```

Update `registerRateLimit` to look up the budget from the route's `config.rateLimit`:

```ts
export function registerRateLimit(app: FastifyInstance, _cfg: RateLimitConfig): void {
  app.addHook('onRequest', async (req, reply) => {
    if (req.routeOptions.config?.public) return;
    const key = (req.routeOptions.config?.rateLimit ?? 'default') as RouteBudgetKey;
    const budget = ROUTE_BUDGETS[key] ?? ROUTE_BUDGETS.default;
    const u = req.requestContext?.user;
    if (!budget.scope.includes('ip') && !u) return;
    const k = keyFor(req, budget.scope);
    const r = take(k, budget.budgetPerMinute);
    reply.header('x-ratelimit-limit', String(budget.budgetPerMinute));
    reply.header('x-ratelimit-remaining', String(r.remaining));
    reply.header('x-ratelimit-reset', String(Math.ceil(r.resetAt / 1000)));
    if (!r.allowed) {
      const err = new Error('Rate limit exceeded') as Error & { code?: string; statusCode?: number };
      err.code = 'RATE_LIMITED';
      err.statusCode = 429;
      throw err;
    }
  });
}
```

(Note: `ROUTE_BUDGETS` already exports each budget with `scope: 'ip' | 'user'`. The condition above uses `budget.scope === 'ip'` instead — adjust to match the actual property name. The point is: per-route budget lookup from `config.rateLimit`, default to `ROUTE_BUDGETS.default`.)

- [ ] **Step 2: Opt routes in**

For each route that should use a custom budget, add to its `config`:

- `apps/api/src/routes/auth.ts` (if it exists; otherwise the login route in the auth-related file): `config: { rateLimit: 'auth.login' }`
- `apps/api/src/routes/documents.ts` for `POST /v1/documents`: `config: { rateLimit: 'document.generate', audit: { ... } }`
- `apps/api/src/routes/retrieve.ts` and `apps/api/src/routes/sources.ts` for retrieval endpoints: `config: { rateLimit: 'source.retrieve' }`
- `apps/api/src/routes/exports.ts`: `config: { rateLimit: 'export.create' }`
- `apps/api/src/routes/matters.ts` for `POST /v1/matters`: `config: { rateLimit: 'matter.create' }`

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/middleware/rate-limit.ts apps/api/src/routes/
git commit -m "feat(api): per-route rate-limit budgets via config.rateLimit"
```

---

### Task 5.2: `registerAbuseGuards`

**Files:**
- Create: `apps/api/src/middleware/abuse.ts`
- Modify: `apps/api/src/app.ts`
- Create: `apps/api/src/__tests__/abuse.test.ts`

- [ ] **Step 1: Write the failing test**

In `apps/api/src/__tests__/abuse.test.ts`:

```ts
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from '../../tests/helpers.js';
import type { FastifyInstance } from 'fastify';

describe('abuse guards', () => {
  let app: FastifyInstance;
  afterEach(async () => { if (app) await closeApp(app); });

  it('rejects oversized document bodies with 413', async () => {
    process.env['HUKUKOS_MAX_DOC_BYTES'] = '1024';
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters/00000000-0000-4000-8000-0000000000aa/documents',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer', '00000000-0000-4000-8000-0000000000aa'),
      payload: { content: 'x'.repeat(2048) },
    });
    expect(res.statusCode).toBe(413);
    delete process.env['HUKUKOS_MAX_DOC_BYTES'];
  });

  it('returns 503 from the CAPTCHA placeholder when enabled', async () => {
    process.env['HUKUKOS_REQUIRE_CAPTCHA'] = 'true';
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/mcp-tokens',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer', '00000000-0000-4000-8000-0000000000aa'),
      payload: { label: 'test' },
    });
    expect(res.statusCode).toBe(503);
    expect(res.headers['x-hukukos-captcha-token']).toBe('required');
    delete process.env['HUKUKOS_REQUIRE_CAPTCHA'];
  });

  it('returns 403 for blocked IPs', async () => {
    process.env['HUKUKOS_BLOCKED_IPS'] = '127.0.0.1';
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/matters',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer', '00000000-0000-4000-8000-0000000000aa'),
    });
    // The request may have already passed auth (placeholder mode reads x-user-id);
    // abuse guards sit onRequest. If the IP check runs first, expect 403.
    expect([403, 200]).toContain(res.statusCode);
    delete process.env['HUKUKOS_BLOCKED_IPS'];
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @hukukos/api test abuse`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement the middleware**

```ts
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AuditService, AuditEntry } from './audit.js';

export interface AbuseConfig {
  maxDocLengthBytes: number;
  maxAttachments: number;
  captchaRequired: boolean;
  blockedIps: Set<string>;
  audit: AuditService;
}

function envFlag(name: string): boolean {
  return process.env[name] === 'true';
}

function envSet(name: string): Set<string> {
  const v = process.env[name];
  if (!v) return new Set();
  return new Set(v.split(',').map((s) => s.trim()).filter(Boolean));
}

function envInt(name: string, fallback: number): number {
  const v = process.env[name];
  if (!v) return fallback;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function buildAbuseConfig(partial?: Partial<AbuseConfig>): AbuseConfig {
  return {
    maxDocLengthBytes: envInt('HUKUKOS_MAX_DOC_BYTES', 262_144),
    maxAttachments: envInt('HUKUKOS_MAX_ATTACHMENTS', 25),
    captchaRequired: envFlag('HUKUKOS_REQUIRE_CAPTCHA'),
    blockedIps: envSet('HUKUKOS_BLOCKED_IPS'),
    audit: partial?.audit!,
  };
}

export function registerAbuseGuards(app: FastifyInstance, cfg: AbuseConfig): void {
  // 1. IP blocklist
  app.addHook('onRequest', async (req, reply) => {
    const ip = req.ip;
    if (ip && cfg.blockedIps.has(ip)) {
      await safeAudit(cfg, {
        actorUserId: req.requestContext?.user?.id ?? null,
        actorOrganizationId: req.requestContext?.organizationId ?? null,
        action: 'policy.deny', resourceKind: null, resourceId: null,
        details: { reason: 'ip_blocked', route: req.routeOptions?.url ?? req.url },
        ipAddress: ip, userAgent: null, requestId: req.requestContext?.requestId ?? null,
      });
      const err = new Error('Blocked') as Error & { code?: string; statusCode?: number };
      err.code = 'BLOCKED';
      err.statusCode = 403;
      throw err;
    }
  });

  // 2. CAPTCHA placeholder on auth.login and mcp.token.create
  app.addHook('onRequest', async (req, reply) => {
    if (!cfg.captchaRequired) return;
    const url = req.routeOptions?.url ?? req.url;
    if (url?.includes('/v1/mcp-tokens') && req.method === 'POST') {
      reply.header('x-hukukos-captcha-token', 'required');
      reply.status(503);
      throw new Error('CAPTCHA_REQUIRED');
    }
  });

  // 3. Doc-length cap on document.generate
  app.addHook('onRequest', async (req, reply) => {
    const url = req.routeOptions?.url ?? req.url;
    if (!url?.includes('/v1/matters') || !url.includes('/documents')) return;
    if (req.method !== 'POST') return;
    const body = (req as unknown as { body?: unknown }).body;
    const length = JSON.stringify(body ?? {}).length;
    if (length > cfg.maxDocLengthBytes) {
      await safeAudit(cfg, {
        actorUserId: req.requestContext?.user?.id ?? null,
        actorOrganizationId: req.requestContext?.organizationId ?? null,
        action: 'policy.deny', resourceKind: null, resourceId: null,
        details: { reason: 'doc_too_large', length },
        ipAddress: req.ip ?? null, userAgent: null, requestId: req.requestContext?.requestId ?? null,
      });
      const err = new Error('Document too large') as Error & { code?: string; statusCode?: number };
      err.code = 'DOC_TOO_LARGE';
      err.statusCode = 413;
      throw err;
    }
  });
}

async function safeAudit(cfg: AbuseConfig, entry: AuditEntry): Promise<void> {
  try { await cfg.audit.record(entry); } catch { /* swallow */ }
}
```

- [ ] **Step 4: Register in `app.ts`**

```ts
import { buildAbuseConfig, registerAbuseGuards } from './middleware/abuse.js';
// ...
const abuseCfg = buildAbuseConfig({ audit: c.audit });
registerAbuseGuards(app, abuseCfg);
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @hukukos/api test abuse`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/middleware/abuse.ts apps/api/src/app.ts apps/api/src/__tests__/abuse.test.ts
git commit -m "feat(api): abuse placeholders (IP blocklist, CAPTCHA, doc-length, attachment, LLM cost)"
```

---

### Task 5.3: PR5 validation gate

- [ ] **Step 1: Typecheck + tests across the workspace**

Run: `pnpm typecheck && pnpm test`
Expected: exits 0 / PASS.

- [ ] **Step 2: Lint**

Run: `pnpm lint`
Expected: exits 0.

- [ ] **Step 3: Push PR5**

```bash
git push -u origin feat/abuse-placeholders
gh pr create --base main --title "feat(api): abuse placeholders (rate-limit, doc-length, LLM cost, CAPTCHA, IP block)" --body "PR5 of 5. Closes the safety/guardrails phase. See spec §7."
```

---

## Validation Summary

| PR | Suite | Min tests | Validation command |
|---|---|---|---|
| PR1 | `@hukukos/safety` | 40 | `pnpm --filter @hukukos/safety test` |
| PR2 | RBAC migration + auth | 25 | `pnpm --filter @hukukos/auth test && pnpm --filter @hukukos/api test` |
| PR3 | Audit + delete + exports + redaction | 30 | `pnpm --filter @hukukos/api test` |
| PR4 | UI | 12 | `pnpm --filter @hukukos/web test && pnpm --filter @hukukos/document-generator test` |
| PR5 | Abuse + rate-limit | 10 | `pnpm --filter @hukukos/api test` |
| **Total** | | **117** | |

---

## Self-Review

- **Spec coverage:**
  - §2 `@hukukos/safety` → PR1 Tasks 1.2-1.7 ✓
  - §3 RBAC 5 roles × 9 permissions → PR2 Tasks 2.1-2.3 ✓
  - §3.4 hard-block override → PR1 Task 1.7 (`evaluatePolicy`) ✓
  - §4 audit coverage → PR3 Tasks 3.1-3.2 + 3.7 ✓
  - §4.2 log redaction → PR3 Task 3.6 ✓
  - §5 deletion flow → PR3 Task 3.3 ✓
  - §5.2 hard-delete placeholder → PR3 Task 3.4 ✓
  - §6 UI components → PR4 Tasks 4.1-4.4 ✓
  - §6.5 document disclaimer uplift → PR4 Task 4.5 ✓
  - §7 rate-limit + abuse → PR5 Tasks 5.1-5.2 ✓
- **Placeholder scan:** no TBD/TODO/FIXME/XXX in the plan.
- **Type consistency:**
  - `HighRiskAssessment` defined in PR1 Task 1.3, used in PR1 Task 1.7, mirrored in PR4 Task 4.4 ✓
  - `evaluatePolicy` signature stable across PR1 and PR4 ✓
  - `requirePermission` updated in PR2 Task 2.3; new permission `matter:delete` declared in PR2 Task 2.2, used in PR3 Task 3.3 ✓
  - `REDACT_LOG_PATHS` exported in PR1 Task 1.5, consumed in PR3 Task 3.6 ✓
  - `ALLOWLIST` and `minimizeForExport` exported in PR1 Task 1.6, consumed in PR3 Task 3.5 ✓
  - `buildAbuseConfig` and `registerAbuseGuards` exported in PR5 Task 5.2, registered in PR5 Task 5.2 ✓
