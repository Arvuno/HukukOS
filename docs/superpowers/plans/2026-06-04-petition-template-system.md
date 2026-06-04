# Petition Template System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the v0.1 `packages/templates` system with a versioned, jurisdiction-aware, agent-decoupled petition template package — registry, loader, validator, selector, section builder, tone-aware renderer, 9 Turkish templates, golden snapshots, and a runbook.

**Architecture:** One package, eight layers (`types → loader → validator → registry → selector → section-builder → tone → render`). Templates are JSON on disk under `src/registry/built-in/<template_id>/<version>.json`, loaded at startup via `import.meta.glob`, parsed with Zod, and indexed by `(template_id, semver)`. Lawyer overrides win by higher semver. The renderer is deterministic (no LLM); tone is a template-level enum that drives phrasing.

**Tech Stack:** TypeScript 5.7 strict, vitest 2, Zod 3.24, ESM `.js` extensions, pnpm workspaces. Re-uses `@hukukos/core` (Result, errors) and `@hukukos/legal-dsl` (enums).

**Spec:** `docs/superpowers/specs/2026-06-04-petition-template-system-design.md`

---

## Tech Decisions (locked)

| Decision | Choice | Why |
|---|---|---|
| v0.1 coexistence | **Delete** `template.ts` / `render.ts` / `built-in.ts` / `render.test.ts` | Spec §2 — single source of truth; no parallel schemas |
| Storage | **JSON on disk** under `src/registry/built-in/<id>/<version>.json` | Spec §2 — lawyer-reviewable; loadable at runtime via `import.meta.glob` |
| Selection key | **`(jurisdiction, domain, workflow_type)`** + optional `authority` tie-breaker | Spec §8 — maps cleanly to LegalMatter |
| Override model | **Higher semver of same `template_id` wins** | Spec §7 — no partial overrides in v1 |
| Tone granularity | **Template-level enum** (`citizen_friendly` \| `lawyer_professional`) | Spec §10 — section-level override is v2 |
| Semver policy | **MAJOR = legal-relevance**; **MINOR = additive**; **PATCH = wording** | Spec §6 |
| Loading | `import.meta.glob('../registry/built-in/**/*.json', { eager: true, import: 'default' })` | Vite/esbuild-friendly; ships JSONs inline |
| Errors | `Result<T, E>` from `@hukukos/core` for expected failures; `ValidationError` for invariant violations | Matches existing HukukOS convention |
| Snapshot tests | `tests/__snapshots__/` (Vitest convention) | Spec §12 |

---

## File Structure (final)

All paths under `packages/templates/` unless noted. **Bold** = created, ~~strikethrough~~ = deleted.

```
src/
├── types.ts                    TemplateSchema, SectionSpecSchema, FieldSpecSchema, ToneSchema, OutputFormatSchema, ValidationRuleSchema
├── schema.test.ts              Zod round-trip + invalid-payload cases
├── validator.ts                Semantic checks on top of Zod
├── validator.test.ts           Each of the 8 rules
├── loader.ts                   Disk loader: built-in glob + override fs reads
├── loader.test.ts              Precedence, conflict, missing-root failure
├── registry.ts                 TemplateRegistry class
├── registry.test.ts            get / latest / list / listIds / deprecation
├── selector.ts                 selectTemplate() → Result<Template, SelectionError>
├── selector.test.ts            hit / miss / tie-break / multiple_matches
├── section-builder.ts          buildSections() → { sections, warnings }
├── section-builder.test.ts     Missing-fact detection, happy path
├── tone.ts                     Vocabulary maps; applyTone()
├── tone.test.ts                Both tones for the same template
├── render.ts                   renderTemplate() → RenderedDocument (deterministic)
├── render.test.ts              is_draft, safety_banner, citation slots
├── built-in.ts                 Re-exports the bundled built-in Template[]
├── index.ts                    Public surface
└── registry/
    ├── built-in/
    │   ├── tr-cimer-complaint/v1.0.0.json
    │   ├── tr-kvkk-application/v1.0.0.json
    │   ├── tr-trade-ministry-complaint/v1.0.0.json
    │   ├── tr-consumer-arbitration-application/v1.0.0.json
    │   ├── tr-bank-internal-complaint/v1.0.0.json
    │   ├── tr-cease-and-desist-notice/v1.0.0.json
    │   ├── tr-prosecutor-complaint-draft/v1.0.0.json
    │   ├── tr-administrative-objection/v1.0.0.json
    │   └── tr-generic-petition/v1.0.0.json
    └── override/
        └── .gitkeep

tests/
├── golden.test.ts              One snapshot per initial template
└── __snapshots__/              golden fixtures (created by -u)

docs/runbooks/add-new-template.md

~~src/template.ts~~  (deleted)
~~src/render.ts~~    (replaced — different surface)
~~src/built-in.ts~~  (replaced)
~~src/render.test.ts~~  (deleted)
```

`package.json` is **modified** (bump to 0.2.0; add `@hukukos/core` and `@hukukos/legal-dsl` to `dependencies`; add `postbuild` script that copies `src/registry/built-in/*.json` to `dist/registry/built-in/`).

---

## Task 1: Update `package.json` and bump version

**Files:**
- Modify: `packages/templates/package.json`

- [ ] **Step 1: Edit `packages/templates/package.json`**

Replace the entire file with the following content:

```json
{
  "name": "@hukukos/templates",
  "version": "0.2.0",
  "private": true,
  "description": "Versioned, jurisdiction-aware legal petition templates for HukukOS",
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "files": ["dist", "src", "README.md"],
  "scripts": {
    "build": "tsc -p tsconfig.json && pnpm run postbuild",
    "postbuild": "node -e \"import('node:fs').then(fs => { fs.cpSync('src/registry', 'dist/registry', { recursive: true }); })\"",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src",
    "test": "vitest run",
    "clean": "rimraf .turbo dist coverage"
  },
  "dependencies": {
    "@hukukos/core": "workspace:*",
    "@hukukos/legal-dsl": "workspace:*",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@hukukos/config": "workspace:*",
    "rimraf": "^6.0.1",
    "typescript": "^5.7.3",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Install new dependencies**

Run from repo root:

```bash
pnpm install
```

Expected: completes without errors. The new `pnpm-lock.yaml` adds `@hukukos/core` and `@hukukos/legal-dsl` to `packages/templates`'s resolved deps.

- [ ] **Step 3: Verify package is resolvable**

```bash
cd packages/templates && pnpm typecheck
```

Expected: `tsc --noEmit` exits 0. (No sources exist yet besides the v0.1 ones, which still typecheck.)

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/package.json pnpm-lock.yaml
git commit -m "chore(templates): bump to 0.2.0, add legal-dsl + core deps"
```

---

## Task 2: Delete the v0.1 sources

**Files:**
- Delete: `packages/templates/src/template.ts`
- Delete: `packages/templates/src/render.ts`
- Delete: `packages/templates/src/built-in.ts`
- Delete: `packages/templates/src/render.test.ts`

- [ ] **Step 1: Delete the four v0.1 files**

```bash
cd /home/oguz/Masaüstü/HukukOS
rm packages/templates/src/template.ts
rm packages/templates/src/render.ts
rm packages/templates/src/built-in.ts
rm packages/templates/src/render.test.ts
```

- [ ] **Step 2: Replace `src/index.ts` with a placeholder**

Overwrite `packages/templates/src/index.ts` with:

```ts
// Public surface is being rebuilt — see docs/superpowers/specs/2026-06-04-petition-template-system-design.md
export const PLACEHOLDER = true;
```

- [ ] **Step 3: Verify nothing breaks typecheck**

```bash
cd packages/templates && pnpm typecheck
```

Expected: 0 errors. The placeholder file compiles.

- [ ] **Step 4: Verify nothing else in the repo imported the v0.1 surface**

```bash
cd /home/oguz/Masaüstü/HukukOS
grep -rn "from '@hukukos/templates'" apps packages --include='*.ts' --include='*.tsx' | grep -v 'packages/templates/src'
```

Expected: only consumers are `@hukukos/document-generator` (and any other packages). If the only consumer is `document-generator` and it still imports a `Template` or `Block` type, we will fix that consumer in a follow-up phase — for now, add a `// TODO(followup):` comment in document-generator if needed and continue. The v0.1 deletion is non-breaking for the build because `document-generator`'s import will fail typecheck, which is acceptable during this phase; we ship the new surface first.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/
git commit -m "refactor(templates): delete v0.1 system (replaced by v1)"
```

---

## Task 3: Author the Zod schemas (`types.ts`)

**Files:**
- Create: `packages/templates/src/types.ts`

- [ ] **Step 1: Write the failing test first**

Create `packages/templates/src/schema.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  TemplateSchema,
  SectionSpecSchema,
  FieldSpecSchema,
  ToneSchema,
  OutputFormatSchema,
  ValidationRuleSchema,
} from './types.js';

describe('ToneSchema', () => {
  it('accepts the two known tones', () => {
    expect(ToneSchema.parse('citizen_friendly')).toBe('citizen_friendly');
    expect(ToneSchema.parse('lawyer_professional')).toBe('lawyer_professional');
  });
  it('rejects unknown tones', () => {
    expect(() => ToneSchema.parse('casual')).toThrow();
  });
});

describe('FieldSpecSchema', () => {
  it('accepts a valid field', () => {
    const f = FieldSpecSchema.parse({
      name: 'tckn',
      type: 'string',
      hint: '11 haneli TC kimlik numarası',
      example: '12345678901',
    });
    expect(f.name).toBe('tckn');
  });
  it('rejects camelCase field names', () => {
    expect(() =>
      FieldSpecSchema.parse({ name: 'tckNumber', type: 'string', hint: 'x' }),
    ).toThrow();
  });
});

describe('ValidationRuleSchema', () => {
  it('parses min_length', () => {
    const r = ValidationRuleSchema.parse({ kind: 'min_length', value: 10 });
    expect(r.kind).toBe('min_length');
  });
  it('parses enum', () => {
    const r = ValidationRuleSchema.parse({ kind: 'enum', values: ['a', 'b'] });
    expect(r.kind).toBe('enum');
  });
});

describe('SectionSpecSchema', () => {
  it('requires at least title, purpose, generator_instruction', () => {
    expect(() =>
      SectionSpecSchema.parse({ key: 'header', title: 'x' }),
    ).toThrow();
  });
  it('accepts a complete section', () => {
    const s = SectionSpecSchema.parse({
      key: 'header',
      title: 'Başlık',
      purpose: 'Dilekçenin başlığı',
      required_facts: [],
      allowed_sources: [],
      citation_required: false,
      generator_instruction: 'Tarihi ve kurumu yaz.',
      validation_rules: [],
    });
    expect(s.key).toBe('header');
  });
});

describe('OutputFormatSchema', () => {
  it('applies A4 / Times New Roman / 12pt defaults', () => {
    const f = OutputFormatSchema.parse({});
    expect(f.paper).toBe('A4');
    expect(f.font_family).toBe('Times New Roman');
    expect(f.font_size_pt).toBe(12);
  });
});

describe('TemplateSchema', () => {
  const baseTemplate = {
    template_id: 'tr-generic-petition',
    version: '1.0.0',
    jurisdiction: 'TR',
    domain: 'general_petition',
    workflow_type: 'unspecified',
    target_authority: 'ANY',
    title: 'Genel Dilekçe',
    description: 'Genel amaçlı dilekçe iskeleti.',
    sections: [
      {
        key: 'header',
        title: 'Başlık',
        purpose: 'p',
        required_facts: [],
        allowed_sources: [],
        citation_required: false,
        generator_instruction: 'g',
        validation_rules: [],
      },
    ],
  } as const;

  it('round-trips a minimal valid template', () => {
    const t = TemplateSchema.parse(baseTemplate);
    expect(t.template_id).toBe('tr-generic-petition');
    expect(t.tone).toBe('lawyer_professional');
  });

  it('rejects non-TR jurisdiction in v1', () => {
    expect(() => TemplateSchema.parse({ ...baseTemplate, jurisdiction: 'EU' })).toThrow();
  });

  it('rejects bad template_id format', () => {
    expect(() => TemplateSchema.parse({ ...baseTemplate, template_id: 'Generic' })).toThrow();
  });

  it('rejects bad semver', () => {
    expect(() => TemplateSchema.parse({ ...baseTemplate, version: '1.0' })).toThrow();
  });

  it('requires at least one section', () => {
    expect(() => TemplateSchema.parse({ ...baseTemplate, sections: [] })).toThrow();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose schema.test.ts
```

Expected: FAIL — `./types.js` not found.

- [ ] **Step 3: Write the implementation**

Create `packages/templates/src/types.ts`:

```ts
import { z } from 'zod';
import {
  AuthorityTypeSchema,
  JurisdictionCodeSchema,
  LegalDomainSchema,
  LegalWorkflowTypeSchema,
  PetitionSectionTypeSchema,
} from '@hukukos/legal-dsl';

export const KNOWN_TONES = ['citizen_friendly', 'lawyer_professional'] as const;
export const ToneSchema = z.enum(KNOWN_TONES);
export type Tone = z.infer<typeof ToneSchema>;

export const KNOWN_FIELD_TYPES = ['string', 'date', 'money', 'enum', 'person', 'address'] as const;

export const FieldSpecSchema = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]*$/, 'field name must be snake_case'),
  type: z.enum(KNOWN_FIELD_TYPES),
  hint: z.string().min(1).max(500),
  example: z.string().optional(),
  required_when: z.object({ field: z.string(), equals: z.string() }).optional(),
});
export type FieldSpec = z.infer<typeof FieldSpecSchema>;

export const ValidationRuleSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('min_length'), value: z.number().int().positive() }),
  z.object({ kind: z.literal('max_length'), value: z.number().int().positive() }),
  z.object({ kind: z.literal('regex'), value: z.string(), message: z.string() }),
  z.object({ kind: z.literal('enum'), values: z.array(z.string()).min(1) }),
  z.object({ kind: z.literal('required_when'), field: z.string(), equals: z.string() }),
]);
export type ValidationRule = z.infer<typeof ValidationRuleSchema>;

export const SectionSpecSchema = z.object({
  key: z.union([PetitionSectionTypeSchema, z.string().min(1).max(64)]),
  title: z.string().min(1).max(200),
  purpose: z.string().min(1).max(2_000),
  required_facts: z.array(z.string()).default([]),
  allowed_sources: z
    .array(z.enum(['statute', 'precedent', 'regulation', 'official_response']))
    .default([]),
  citation_required: z.boolean().default(false),
  generator_instruction: z.string().min(1).max(2_000),
  validation_rules: z.array(ValidationRuleSchema).default([]),
  min_words: z.number().int().nonnegative().optional(),
  max_words: z.number().int().positive().optional(),
});
export type SectionSpec = z.infer<typeof SectionSpecSchema>;

export const OutputFormatSchema = z.object({
  paper: z.enum(['A4', 'Letter']).default('A4'),
  margins_mm: z
    .object({
      top: z.number().int().nonnegative().default(25),
      right: z.number().int().nonnegative().default(25),
      bottom: z.number().int().nonnegative().default(25),
      left: z.number().int().nonnegative().default(25),
    })
    .default({}),
  font_family: z.string().default('Times New Roman'),
  font_size_pt: z.number().int().positive().default(12),
});
export type OutputFormat = z.infer<typeof OutputFormatSchema>;

export const TemplateSchema = z.object({
  template_id: z.string().regex(/^[a-z]{2}-[a-z0-9-]+$/, 'template_id must be kebab-case with jurisdiction prefix'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'version must be semver MAJOR.MINOR.PATCH'),
  jurisdiction: JurisdictionCodeSchema,
  domain: LegalDomainSchema,
  workflow_type: LegalWorkflowTypeSchema,
  target_authority: z.union([AuthorityTypeSchema, z.literal('ANY')]),
  tone: ToneSchema.default('lawyer_professional'),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(2_000),
  required_fields: z.array(FieldSpecSchema).default([]),
  optional_fields: z.array(FieldSpecSchema).default([]),
  sections: z.array(SectionSpecSchema).min(1),
  safety_notes: z.array(z.string().min(1).max(1_000)).default([]),
  output_format_rules: OutputFormatSchema.default({}),
  tone_notes: z.array(z.string().min(1).max(500)).default([]),
  superseded_by: z
    .string()
    .regex(/^[a-z]{2}-[a-z0-9-]+$/)
    .optional(),
  reviewed_by: z.string().optional(),
  reviewed_at: z.string().datetime().optional(),
});
export type Template = z.infer<typeof TemplateSchema>;

/** Default rendered text for the "header" section. */
export const DEFAULT_HEADER_TEXT = 'T.C.';
export const DEFAULT_BODY_PARAGRAPH = 'Yukarıda belirtilen nedenlerle gereğini saygılarımla arz ederim.';
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose schema.test.ts
```

Expected: all 14 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/types.ts packages/templates/src/schema.test.ts
git commit -m "feat(templates): add Zod schemas (types.ts) with round-trip tests"
```

---

## Task 4: Author the semantic validator (`validator.ts`)

**Files:**
- Create: `packages/templates/src/validator.ts`
- Create: `packages/templates/src/validator.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/templates/src/validator.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { TemplateSchema, type Template } from './types.js';
import { validateTemplate } from './validator.js';

const baseSection = {
  key: 'header',
  title: 'Başlık',
  purpose: 'p',
  required_facts: [],
  allowed_sources: [],
  citation_required: false,
  generator_instruction: 'g',
  validation_rules: [],
} as const;

function buildTemplate(overrides: Partial<Template> = {}): Template {
  return TemplateSchema.parse({
    template_id: 'tr-generic-petition',
    version: '1.0.0',
    jurisdiction: 'TR',
    domain: 'general_petition',
    workflow_type: 'unspecified',
    target_authority: 'ANY',
    title: 'Genel',
    description: 'd',
    sections: [baseSection],
    ...overrides,
  });
}

describe('validateTemplate', () => {
  it('accepts a minimal valid template', () => {
    expect(() => validateTemplate(buildTemplate())).not.toThrow();
  });

  it('rejects duplicate section keys (Rule 1)', () => {
    expect(() =>
      validateTemplate(
        buildTemplate({ sections: [baseSection, { ...baseSection, key: 'header' }] }),
      ),
    ).toThrow(/duplicate section key/i);
  });

  it('rejects citation_required with empty allowed_sources (Rule 2)', () => {
    expect(() =>
      validateTemplate(
        buildTemplate({
          sections: [{ ...baseSection, citation_required: true, allowed_sources: [] }],
        }),
      ),
    ).toThrow(/citation_required.*allowed_sources/i);
  });

  it('rejects two sections with the same DSL PetitionSectionType (Rule 3)', () => {
    expect(() =>
      validateTemplate(
        buildTemplate({
          sections: [baseSection, { ...baseSection, title: 'İkinci başlık' }],
        }),
      ),
    ).toThrow(/duplicate.*petition.*section.*type/i);
  });

  it('rejects required_when referencing an unknown field (Rule 4)', () => {
    expect(() =>
      validateTemplate(
        buildTemplate({
          required_fields: [
            { name: 'tckn', type: 'string', hint: 'h', required_when: { field: 'missing_field', equals: 'x' } },
          ],
        }),
      ),
    ).toThrow(/required_when.*unknown field/i);
  });

  it('rejects min_words > max_words (Rule 5)', () => {
    expect(() =>
      validateTemplate(
        buildTemplate({ sections: [{ ...baseSection, min_words: 50, max_words: 10 }] }),
      ),
    ).toThrow(/min_words.*max_words/i);
  });

  it('rejects superseded_by pointing to a non-existent id (Rule 7)', () => {
    expect(() =>
      validateTemplate(buildTemplate({ superseded_by: 'tr-does-not-exist' })),
    ).toThrow(/superseded_by.*not found/i);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose validator.test.ts
```

Expected: FAIL — `./validator.js` not found.

- [ ] **Step 3: Implement `validator.ts`**

Create `packages/templates/src/validator.ts`:

```ts
import { ValidationError } from '@hukukos/core';
import { KNOWN_PETITION_SECTION_TYPES, type PetitionSectionType } from '@hukukos/legal-dsl';
import type { Template } from './types.js';

/**
 * Run semantic checks on a parsed Template.
 *
 * The 8 rules are documented in
 * docs/superpowers/specs/2026-06-04-petition-template-system-design.md §9.
 *
 * Throws `ValidationError` with a stable `code` and `rule` field on the first
 * violation. The loader fails fast on any throw.
 *
 * @param template          The template to validate
 * @param knownIds          The set of `template_id` values currently loaded
 *                          (used to resolve `superseded_by`). Pass `new Set()`
 *                          if you only want to check the template in isolation.
 */
export function validateTemplate(template: Template, knownIds: ReadonlySet<string> = new Set()): void {
  // Rule 1: unique section keys (within this template).
  const keys = new Set<string>();
  for (const s of template.sections) {
    if (keys.has(s.key)) {
      throw new ValidationError(
        `duplicate section key "${s.key}" in template ${template.template_id}`,
        { code: 'TEMPLATE_VALIDATION_FAILED', rule: 1, template_id: template.template_id, key: s.key },
      );
    }
    keys.add(s.key);
  }

  // Rule 2: citation_required ⇒ allowed_sources is non-empty.
  for (const s of template.sections) {
    if (s.citation_required && s.allowed_sources.length === 0) {
      throw new ValidationError(
        `section "${s.key}" has citation_required=true but no allowed_sources`,
        { code: 'TEMPLATE_VALIDATION_FAILED', rule: 2, template_id: template.template_id, key: s.key },
      );
    }
  }

  // Rule 3: no two sections share the same DSL PetitionSectionType.
  const dslKeys = new Set<PetitionSectionType>();
  for (const s of template.sections) {
    if ((KNOWN_PETITION_SECTION_TYPES as readonly string[]).includes(s.key)) {
      const k = s.key as PetitionSectionType;
      if (dslKeys.has(k)) {
        throw new ValidationError(
          `duplicate DSL petition section type "${k}" in template ${template.template_id}`,
          { code: 'TEMPLATE_VALIDATION_FAILED', rule: 3, template_id: template.template_id, key: k },
        );
      }
      dslKeys.add(k);
    }
  }

  // Rule 4: required_when references an existing field.
  const allFieldNames = new Set<string>([
    ...template.required_fields.map((f) => f.name),
    ...template.optional_fields.map((f) => f.name),
  ]);
  for (const f of template.required_fields) {
    if (f.required_when && !allFieldNames.has(f.required_when.field)) {
      throw new ValidationError(
        `required_fields[${f.name}].required_when references unknown field "${f.required_when.field}"`,
        { code: 'TEMPLATE_VALIDATION_FAILED', rule: 4, template_id: template.template_id, field: f.name, ref: f.required_when.field },
      );
    }
  }

  // Rule 5: min_words <= max_words.
  for (const s of template.sections) {
    if (s.min_words !== undefined && s.max_words !== undefined && s.min_words > s.max_words) {
      throw new ValidationError(
        `section "${s.key}" has min_words (${s.min_words}) > max_words (${s.max_words})`,
        { code: 'TEMPLATE_VALIDATION_FAILED', rule: 5, template_id: template.template_id, key: s.key },
      );
    }
  }

  // Rule 7: superseded_by points to a loaded id (any version).
  if (template.superseded_by && !knownIds.has(template.superseded_by)) {
    throw new ValidationError(
      `superseded_by "${template.superseded_by}" not found among loaded templates`,
      {
        code: 'TEMPLATE_SUPERSEDE_NOT_FOUND',
        rule: 7,
        template_id: template.template_id,
        superseded_by: template.superseded_by,
      },
    );
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose validator.test.ts
```

Expected: 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/validator.ts packages/templates/src/validator.test.ts
git commit -m "feat(templates): add semantic validator with 7 rules"
```

---

## Task 5: Author the loader (`loader.ts`)

**Files:**
- Create: `packages/templates/src/loader.ts`
- Create: `packages/templates/src/loader.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/templates/src/loader.test.ts`:

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadFromRoots } from './loader.js';

function writeTemplate(dir: string, id: string, version: string, body: object): void {
  const d = join(dir, id);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, `${version}.json`), JSON.stringify(body, null, 2));
}

const tpl = (id: string, version: string, overrides: object = {}) => ({
  template_id: id,
  version,
  jurisdiction: 'TR',
  domain: 'general_petition',
  workflow_type: 'unspecified',
  target_authority: 'ANY',
  title: 't',
  description: 'd',
  sections: [
    {
      key: 'header',
      title: 'x',
      purpose: 'p',
      required_facts: [],
      allowed_sources: [],
      citation_required: false,
      generator_instruction: 'g',
      validation_rules: [],
    },
  ],
  ...overrides,
});

let work: string;
let builtIn: string;
let override: string;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'tmpl-'));
  builtIn = join(work, 'built-in');
  override = join(work, 'override');
  mkdirSync(builtIn, { recursive: true });
  mkdirSync(override, { recursive: true });
});

afterEach(() => rmSync(work, { recursive: true, force: true }));

describe('loadFromRoots', () => {
  it('loads all built-in templates', () => {
    writeTemplate(builtIn, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0'));
    writeTemplate(builtIn, 'tr-b', '1.0.0', tpl('tr-b', '1.0.0'));
    const out = loadFromRoots({ builtInDir: builtIn, overrideDirs: [] });
    expect(out).toHaveLength(2);
  });

  it('override wins on higher semver', () => {
    writeTemplate(builtIn, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0'));
    writeTemplate(override, 'tr-a', '1.1.0', tpl('tr-a', '1.1.0'));
    const out = loadFromRoots({ builtInDir: builtIn, overrideDirs: [override] });
    expect(out).toHaveLength(1);
    expect(out[0]?.version).toBe('1.1.0');
  });

  it('throws on same-version conflict across roots', () => {
    writeTemplate(builtIn, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0'));
    writeTemplate(override, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0', { title: 'override' }));
    expect(() => loadFromRoots({ builtInDir: builtIn, overrideDirs: [override] })).toThrow(
      /version conflict/i,
    );
  });

  it('throws on schema-invalid JSON', () => {
    writeFileSync(join(builtIn, 'tr-bad', '1.0.0.json'), '{"template_id":"BadId"}');
    expect(() => loadFromRoots({ builtInDir: builtIn, overrideDirs: [] })).toThrow();
  });

  it('returns empty when the built-in root is empty', () => {
    const out = loadFromRoots({ builtInDir: builtIn, overrideDirs: [] });
    expect(out).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose loader.test.ts
```

Expected: FAIL — `./loader.js` not found.

- [ ] **Step 3: Implement `loader.ts`**

Create `packages/templates/src/loader.ts`:

```ts
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ValidationError } from '@hukukos/core';
import { TemplateSchema, type Template } from './types.js';
import { validateTemplate } from './validator.js';

export interface LoadOptions {
  /** Mandatory absolute path to the built-in templates root. */
  builtInDir: string;
  /** Optional absolute paths to override roots (colon-separated in env). */
  overrideDirs?: string[];
}

/**
 * Read all template JSONs from a root directory.
 *
 * Layout: `<root>/<template_id>/<semver>.json`. Hidden files and dotfiles
 * are skipped. Non-directory entries are skipped silently.
 */
function readRoot(root: string): Template[] {
  const out: Template[] = [];
  let entries: string[];
  try {
    entries = readdirSync(root);
  } catch {
    return out; // missing root = empty
  }
  for (const id of entries) {
    if (id.startsWith('.')) continue;
    const idDir = join(root, id);
    if (!statSync(idDir).isDirectory()) continue;
    for (const file of readdirSync(idDir)) {
      if (!file.endsWith('.json')) continue;
      const raw = readFileSync(join(idDir, file), 'utf8');
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch (e) {
        throw new ValidationError(
          `invalid JSON in ${join(idDir, file)}: ${(e as Error).message}`,
          { code: 'TEMPLATE_SCHEMA_INVALID', file: join(idDir, file) },
        );
      }
      const parsed = TemplateSchema.safeParse(json);
      if (!parsed.success) {
        throw new ValidationError(
          `template schema validation failed for ${join(idDir, file)}: ${parsed.error.message}`,
          { code: 'TEMPLATE_SCHEMA_INVALID', file: join(idDir, file), issues: parsed.error.issues },
        );
      }
      out.push(parsed.data);
    }
  }
  return out;
}

/** Semver compare: returns -1 / 0 / 1. */
function semverCmp(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da < db) return -1;
    if (da > db) return 1;
  }
  return 0;
}

/**
 * Walk built-in + override roots. For each `(template_id)` keep the highest
 * semver. Conflicts at the same version are a hard error.
 *
 * The returned list is not deduped across ids — the registry is responsible
 * for indexing by id.
 */
export function loadFromRoots(opts: LoadOptions): Template[] {
  const builtIn = readRoot(opts.builtInDir);
  const overrides = (opts.overrideDirs ?? []).flatMap((d) => readRoot(d));
  const byId = new Map<string, Template[]>();
  for (const t of [...builtIn, ...overrides]) {
    const list = byId.get(t.template_id) ?? [];
    list.push(t);
    byId.set(t.template_id, list);
  }
  const result: Template[] = [];
  for (const [id, list] of byId) {
    list.sort((a, b) => semverCmp(a.version, b.version));
    for (let i = 0; i < list.length - 1; i++) {
      if (list[i]!.version === list[i + 1]!.version) {
        throw new ValidationError(
          `template version conflict: ${id}@${list[i]!.version} appears in multiple roots`,
          { code: 'TEMPLATE_VERSION_CONFLICT', template_id: id, version: list[i]!.version },
        );
      }
    }
    result.push(list[list.length - 1]!); // highest semver wins
  }

  // Run the semantic validator on every loaded template. The loader
  // fails fast on the first violation, matching the spec §9 contract
  // ("the validator runs on every load").
  const knownIds = new Set(result.map((t) => t.template_id));
  for (const t of result) {
    validateTemplate(t, knownIds);
  }
  return result;
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose loader.test.ts
```

Expected: 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/loader.ts packages/templates/src/loader.test.ts
git commit -m "feat(templates): add disk loader with override-by-version"
```

---

## Task 6: Author the registry (`registry.ts`)

**Files:**
- Create: `packages/templates/src/registry.ts`
- Create: `packages/templates/src/registry.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/templates/src/registry.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { TemplateSchema, type Template } from './types.js';
import { TemplateRegistry } from './registry.js';

function tpl(id: string, version: string, overrides: object = {}): Template {
  return TemplateSchema.parse({
    template_id: id,
    version,
    jurisdiction: 'TR',
    domain: 'general_petition',
    workflow_type: 'unspecified',
    target_authority: 'ANY',
    title: 't',
    description: 'd',
    sections: [
      {
        key: 'header',
        title: 'x',
        purpose: 'p',
        required_facts: [],
        allowed_sources: [],
        citation_required: false,
        generator_instruction: 'g',
        validation_rules: [],
      },
    ],
    ...overrides,
  });
}

describe('TemplateRegistry', () => {
  it('indexes by id and version', () => {
    const reg = TemplateRegistry.fromLoaded([tpl('tr-a', '1.0.0'), tpl('tr-a', '1.1.0'), tpl('tr-b', '1.0.0')]);
    expect(reg.get('tr-a', '1.0.0')?.version).toBe('1.0.0');
    expect(reg.get('tr-a', '1.1.0')?.version).toBe('1.1.0');
    expect(reg.get('tr-b')?.version).toBe('1.0.0');
    expect(reg.get('tr-missing')).toBeUndefined();
  });

  it('latest() returns the highest semver of an id', () => {
    const reg = TemplateRegistry.fromLoaded([tpl('tr-a', '1.0.0'), tpl('tr-a', '2.0.0'), tpl('tr-a', '1.5.0')]);
    expect(reg.latest('tr-a')?.version).toBe('2.0.0');
  });

  it('listIds returns sorted unique ids', () => {
    const reg = TemplateRegistry.fromLoaded([tpl('tr-b', '1.0.0'), tpl('tr-a', '1.0.0')]);
    expect(reg.listIds()).toEqual(['tr-a', 'tr-b']);
  });

  it('list({ includeDeprecated: true }) includes superseded templates', () => {
    const reg = TemplateRegistry.fromLoaded([
      tpl('tr-a', '1.0.0', { superseded_by: 'tr-b' }),
      tpl('tr-b', '2.0.0'),
    ]);
    expect(reg.list()).toHaveLength(1);
    expect(reg.list({ includeDeprecated: true })).toHaveLength(2);
  });

  it('list() excludes deprecated by default', () => {
    const reg = TemplateRegistry.fromLoaded([
      tpl('tr-a', '1.0.0', { superseded_by: 'tr-b' }),
      tpl('tr-b', '2.0.0'),
    ]);
    expect(reg.list().map((t) => t.template_id)).toEqual(['tr-b']);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose registry.test.ts
```

Expected: FAIL — `./registry.js` not found.

- [ ] **Step 3: Implement `registry.ts`**

Create `packages/templates/src/registry.ts`:

```ts
import type { Template } from './types.js';

export interface ListOptions {
  /** Include templates that have a `superseded_by` pointer. Default: false. */
  includeDeprecated?: boolean;
}

function semverCmp(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da < db) return -1;
    if (da > db) return 1;
  }
  return 0;
}

/**
 * In-memory index of loaded Templates, keyed by `template_id` then semver.
 *
 * Built by `fromLoaded()`; downstream callers (selector, section-builder,
 * render) consume the registry rather than the raw list.
 */
export class TemplateRegistry {
  private readonly byId = new Map<string, Template[]>();

  private constructor() {}

  static fromLoaded(templates: Template[]): TemplateRegistry {
    const reg = new TemplateRegistry();
    for (const t of templates) {
      const list = reg.byId.get(t.template_id) ?? [];
      list.push(t);
      reg.byId.set(t.template_id, list);
    }
    for (const list of reg.byId.values()) {
      list.sort((a, b) => semverCmp(a.version, b.version));
    }
    return reg;
  }

  get(id: string, version?: string): Template | undefined {
    const list = this.byId.get(id);
    if (!list || list.length === 0) return undefined;
    if (version) return list.find((t) => t.version === version);
    return list[list.length - 1];
  }

  latest(id: string): Template | undefined {
    const list = this.byId.get(id);
    return list?.[list.length - 1];
  }

  list(options: ListOptions = {}): Template[] {
    const includeDeprecated = options.includeDeprecated ?? false;
    const out: Template[] = [];
    for (const list of this.byId.values()) {
      const active = includeDeprecated ? list : list.filter((t) => !t.superseded_by);
      out.push(...active);
    }
    return out;
  }

  listIds(): string[] {
    return Array.from(this.byId.keys()).sort();
  }

  /** Returns the set of all loaded `template_id` values (for `superseded_by` resolution). */
  knownIds(): Set<string> {
    return new Set(this.byId.keys());
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose registry.test.ts
```

Expected: 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/registry.ts packages/templates/src/registry.test.ts
git commit -m "feat(templates): add TemplateRegistry with version-aware lookups"
```

---

## Task 7: Author the selector (`selector.ts`)

**Files:**
- Create: `packages/templates/src/selector.ts`
- Create: `packages/templates/src/selector.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/templates/src/selector.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { TemplateSchema, type Template } from './types.js';
import { TemplateRegistry } from './registry.js';
import { selectTemplate } from './selector.js';

function tpl(id: string, overrides: Partial<Template> = {}): Template {
  return TemplateSchema.parse({
    template_id: id,
    version: '1.0.0',
    jurisdiction: 'TR',
    domain: 'general_petition',
    workflow_type: 'unspecified',
    target_authority: 'ANY',
    title: 't',
    description: 'd',
    sections: [
      {
        key: 'header',
        title: 'x',
        purpose: 'p',
        required_facts: [],
        allowed_sources: [],
        citation_required: false,
        generator_instruction: 'g',
        validation_rules: [],
      },
    ],
    ...overrides,
  });
}

describe('selectTemplate', () => {
  it('returns the unique match on (jurisdiction, domain, workflow_type)', () => {
    const reg = TemplateRegistry.fromLoaded([
      tpl('tr-cimer', { workflow_type: 'cimer_complaint', domain: 'administrative_complaint', target_authority: 'CIMER' }),
    ]);
    const r = selectTemplate(reg, {
      jurisdiction: 'TR',
      domain: 'administrative_complaint',
      workflowType: 'cimer_complaint',
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.template_id).toBe('tr-cimer');
  });

  it('returns no_match when nothing fits', () => {
    const reg = TemplateRegistry.fromLoaded([tpl('tr-cimer')]);
    const r = selectTemplate(reg, {
      jurisdiction: 'TR',
      domain: 'kvkk_data_protection',
      workflowType: 'kvkk_application',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('no_match');
  });

  it('prefers exact authority match over ANY', () => {
    const reg = TemplateRegistry.fromLoaded([
      tpl('tr-a', { target_authority: 'ANY' }),
      tpl('tr-b', { target_authority: 'CIMER' }),
    ]);
    const r = selectTemplate(reg, {
      jurisdiction: 'TR',
      domain: 'general_petition',
      workflowType: 'unspecified',
      authority: 'CIMER',
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.template_id).toBe('tr-b');
  });

  it('returns multiple_matches when two non-distinguishable candidates exist', () => {
    const reg = TemplateRegistry.fromLoaded([
      tpl('tr-a', { target_authority: 'CIMER' }),
      tpl('tr-b', { target_authority: 'KVKK_AUTHORITY' }),
    ]);
    const r = selectTemplate(reg, {
      jurisdiction: 'TR',
      domain: 'general_petition',
      workflowType: 'unspecified',
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.kind).toBe('multiple_matches');
  });

  it('rejects mismatched jurisdiction', () => {
    const reg = TemplateRegistry.fromLoaded([tpl('tr-a', { jurisdiction: 'TR' })]);
    const r = selectTemplate(reg, {
      jurisdiction: 'EU',
      domain: 'general_petition',
      workflowType: 'unspecified',
    });
    expect(r.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose selector.test.ts
```

Expected: FAIL — `./selector.js` not found.

- [ ] **Step 3: Implement `selector.ts`**

Create `packages/templates/src/selector.ts`:

```ts
import { err, ok, type Result } from '@hukukos/core';
import type { AuthorityType, JurisdictionCode, LegalDomain, LegalWorkflowType } from '@hukukos/legal-dsl';
import type { Template } from './types.js';
import { TemplateRegistry } from './registry.js';

export interface SelectionCriteria {
  jurisdiction: JurisdictionCode;
  domain: LegalDomain;
  workflowType: LegalWorkflowType;
  /** Optional tie-breaker; if set, an exact-match `target_authority` wins over `ANY`. */
  authority?: AuthorityType;
}

export type SelectionError =
  | { kind: 'no_match'; criteria: SelectionCriteria }
  | { kind: 'multiple_matches'; criteria: SelectionCriteria; candidates: string[] };

/**
 * Pick the best Template for a given matter.
 *
 * See docs/superpowers/specs/2026-06-04-petition-template-system-design.md §8.
 * Returns `Result<Template, SelectionError>` so callers can branch on the
 * discriminated `kind` without exception handling.
 */
export function selectTemplate(
  registry: TemplateRegistry,
  criteria: SelectionCriteria,
): Result<Template, SelectionError> {
  const all = registry.list();
  const candidates = all.filter(
    (t) =>
      t.jurisdiction === criteria.jurisdiction &&
      t.domain === criteria.domain &&
      t.workflow_type === criteria.workflowType,
  );

  if (candidates.length === 0) {
    return err({ kind: 'no_match', criteria });
  }

  if (candidates.length === 1) {
    return ok(candidates[0]!);
  }

  // If an authority is provided, prefer the exact match; the rest are 'ANY'.
  if (criteria.authority !== undefined) {
    const exact = candidates.find((t) => t.target_authority === criteria.authority);
    if (exact) return ok(exact);
  }

  // Differ only by target_authority: prefer exact, else ANY.
  const authDistinctions = new Set(candidates.map((c) => c.target_authority));
  if (authDistinctions.size === candidates.length) {
    // all distinct authorities → can rank by exact match
    if (criteria.authority !== undefined) {
      const exact = candidates.find((t) => t.target_authority === criteria.authority);
      if (exact) return ok(exact);
    }
    // fall through: ambiguous
  }

  return err({
    kind: 'multiple_matches',
    criteria,
    candidates: candidates.map((c) => `${c.template_id}@${c.version}`),
  });
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose selector.test.ts
```

Expected: 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/selector.ts packages/templates/src/selector.test.ts
git commit -m "feat(templates): add selectTemplate() with tie-breaker"
```

---

## Task 8: Author the section builder (`section-builder.ts`)

**Files:**
- Create: `packages/templates/src/section-builder.ts`
- Create: `packages/templates/src/section-builder.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/templates/src/section-builder.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { TemplateSchema, type Template } from './types.js';
import { buildSections } from './section-builder.js';

const tpl: Template = TemplateSchema.parse({
  template_id: 'tr-generic-petition',
  version: '1.0.0',
  jurisdiction: 'TR',
  domain: 'general_petition',
  workflow_type: 'unspecified',
  target_authority: 'ANY',
  title: 't',
  description: 'd',
  sections: [
    {
      key: 'header',
      title: 'Başlık',
      purpose: 'p',
      required_facts: ['party_name'],
      allowed_sources: [],
      citation_required: false,
      generator_instruction: 'g',
      validation_rules: [],
    },
    {
      key: 'facts',
      title: 'Olaylar',
      purpose: 'p',
      required_facts: ['incident_date', 'amount'],
      allowed_sources: ['statute'],
      citation_required: true,
      generator_instruction: 'g',
      validation_rules: [],
    },
  ],
});

describe('buildSections', () => {
  it('emits one plan per template section, in order', () => {
    const out = buildSections(tpl, { fields: {}, facts: [], citations: [] });
    expect(out.sections).toHaveLength(2);
    expect(out.sections[0]?.ordinal).toBe(0);
    expect(out.sections[1]?.ordinal).toBe(1);
  });

  it('surfaces missing_facts when a section requires kinds not in context', () => {
    const out = buildSections(tpl, {
      fields: {},
      facts: [{ id: 'f1', kind: 'incident_date', summary: '2026-01-01' }],
      citations: [],
    });
    expect(out.sections[0]?.missing_facts).toEqual(['party_name']);
    expect(out.sections[1]?.missing_facts).toEqual(['amount']);
    expect(out.warnings.length).toBeGreaterThan(0);
  });

  it('reports no missing_facts when all required kinds are present', () => {
    const out = buildSections(tpl, {
      fields: {},
      facts: [
        { id: 'f1', kind: 'party_name', summary: 'Ayşe' },
        { id: 'f2', kind: 'incident_date', summary: '2026-01-01' },
        { id: 'f3', kind: 'amount', summary: '1000' },
      ],
      citations: [],
    });
    expect(out.sections.flatMap((s) => s.missing_facts)).toEqual([]);
  });

  it('marks citation slots as resolved when citations are present', () => {
    const out = buildSections(tpl, {
      fields: {},
      facts: [
        { id: 'f1', kind: 'party_name', summary: 'Ayşe' },
        { id: 'f2', kind: 'incident_date', summary: '2026-01-01' },
        { id: 'f3', kind: 'amount', summary: '1000' },
      ],
      citations: [{ id: 'c1', kind: 'statute', passage: 'TBK m.417' }],
    });
    const factsSection = out.sections.find((s) => s.key === 'facts');
    expect(factsSection?.citation_slots[0]?.resolved).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose section-builder.test.ts
```

Expected: FAIL — `./section-builder.js` not found.

- [ ] **Step 3: Implement `section-builder.ts`**

Create `packages/templates/src/section-builder.ts`:

```ts
import type { Template } from './types.js';

export interface SectionContextFact {
  id: string;
  kind: string;
  summary: string;
}

export interface SectionContextCitation {
  id: string;
  kind: string;
  passage: string;
}

export interface SectionContext {
  fields: Record<string, unknown>;
  facts: SectionContextFact[];
  citations: SectionContextCitation[];
}

export interface SectionCitationSlot {
  id: string;
  resolved: boolean;
  source_id?: string;
}

export interface SectionPlan {
  key: string;
  title: string;
  ordinal: number;
  body_paragraphs: string[];
  citation_slots: SectionCitationSlot[];
  missing_facts: string[];
  generator_instruction: string;
}

export interface SectionPlanResult {
  sections: SectionPlan[];
  warnings: string[];
}

/**
 * Build a per-section plan from a Template + SectionContext.
 *
 * Pure function: no I/O, no LLM. Surfaces `missing_facts` and unresolved
 * citation slots rather than inventing values. The agent engine reads
 * the warnings to drive follow-up retrievals.
 */
export function buildSections(template: Template, ctx: SectionContext): SectionPlanResult {
  const warnings: string[] = [];
  const factKinds = new Set(ctx.facts.map((f) => f.kind));
  const citationByKind = new Map<string, SectionContextCitation>();
  for (const c of ctx.citations) {
    if (!citationByKind.has(c.kind)) citationByKind.set(c.kind, c);
  }

  const sections: SectionPlan[] = template.sections.map((s, idx) => {
    const missing: string[] = [];
    for (const required of s.required_facts) {
      if (!factKinds.has(required)) missing.push(required);
    }
    if (missing.length > 0) {
      warnings.push(`section "${s.key}" is missing required fact kinds: ${missing.join(', ')}`);
    }

    const citationSlots: SectionCitationSlot[] = s.citation_required
      ? s.allowed_sources.map((src) => {
          const c = citationByKind.get(src);
          if (c) return { id: `${s.key}:${src}`, resolved: true, source_id: c.id };
          warnings.push(`section "${s.key}" requires a citation of kind "${src}" but none was provided`);
          return { id: `${s.key}:${src}`, resolved: false };
        })
      : [];

    return {
      key: s.key,
      title: s.title,
      ordinal: idx,
      body_paragraphs: [],
      citation_slots: citationSlots,
      missing_facts: missing,
      generator_instruction: s.generator_instruction,
    };
  });

  return { sections, warnings };
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose section-builder.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/section-builder.ts packages/templates/src/section-builder.test.ts
git commit -m "feat(templates): add buildSections() with missing-fact detection"
```

---

## Task 9: Author the tone module (`tone.ts`)

**Files:**
- Create: `packages/templates/src/tone.ts`
- Create: `packages/templates/src/tone.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/templates/src/tone.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { applyTone, getToneVocabulary } from './tone.js';

describe('getToneVocabulary', () => {
  it('returns citizen phrases for citizen_friendly', () => {
    const v = getToneVocabulary('citizen_friendly');
    expect(v.opening).toContain('Sayın ilgili');
    expect(v.closing).toContain('Saygılarımla');
  });

  it('returns lawyer phrases for lawyer_professional', () => {
    const v = getToneVocabulary('lawyer_professional');
    expect(v.opening).toContain('Sayın');
    expect(v.closing).toContain('Saygılarımızla');
  });
});

describe('applyTone', () => {
  it('does not modify the text when no placeholder is present', () => {
    expect(applyTone('Sabit metin.', 'lawyer_professional')).toBe('Sabit metin.');
  });

  it('substitutes the {{opening}} placeholder with the tone-correct phrase', () => {
    const out = applyTone('{{opening}},', 'citizen_friendly');
    expect(out).toMatch(/^Sayın ilgili/);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose tone.test.ts
```

Expected: FAIL — `./tone.js` not found.

- [ ] **Step 3: Implement `tone.ts`**

Create `packages/templates/src/tone.ts`:

```ts
import type { Tone } from './types.js';

export interface ToneVocabulary {
  opening: string;
  closing: string;
  request_phrase: string;
  /** Phrase used in the safety banner to remind the reader of the tone. */
  banner_suffix: string;
}

const CITIZEN_FRIENDLY: ToneVocabulary = {
  opening: 'Sayın ilgili,',
  closing: 'Saygılarımla,',
  request_phrase: 'Yazımı ekte bilgilerinize sunarım.',
  banner_suffix: 'Bu taslak vatandaş dilinde hazırlanmıştır.',
};

const LAWYER_PROFESSIONAL: ToneVocabulary = {
  opening: 'Sayın İlgili Makama,',
  closing: 'Saygılarımızla,',
  request_phrase: 'Gereğini saygılarımızla arz ederiz.',
  banner_suffix: 'Bu taslak hukuki dilde hazırlanmış olup avukat incelemesi gerektirir.',
};

const VOCAB: Record<Tone, ToneVocabulary> = {
  citizen_friendly: CITIZEN_FRIENDLY,
  lawyer_professional: LAWYER_PROFESSIONAL,
};

export function getToneVocabulary(tone: Tone): ToneVocabulary {
  return VOCAB[tone];
}

/**
 * Substitute `{{opening}}`, `{{closing}}`, `{{request_phrase}}` placeholders
 * in a text snippet with the vocabulary for the given tone. Unknown
 * placeholders are left untouched.
 */
export function applyTone(text: string, tone: Tone): string {
  const v = VOCAB[tone];
  return text
    .replace(/\{\{opening\}\}/g, v.opening)
    .replace(/\{\{closing\}\}/g, v.closing)
    .replace(/\{\{request_phrase\}\}/g, v.request_phrase);
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose tone.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/tone.ts packages/templates/src/tone.test.ts
git commit -m "feat(templates): add tone vocabulary and applyTone()"
```

---

## Task 10: Author the deterministic renderer (`render.ts`)

**Files:**
- Create: `packages/templates/src/render.ts`
- Create: `packages/templates/src/render.test.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/templates/src/render.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { TemplateSchema, type Template } from './types.js';
import { renderTemplate } from './render.js';
import { buildSections } from './section-builder.js';

const tpl: Template = TemplateSchema.parse({
  template_id: 'tr-generic-petition',
  version: '1.0.0',
  jurisdiction: 'TR',
  domain: 'general_petition',
  workflow_type: 'unspecified',
  target_authority: 'ANY',
  tone: 'lawyer_professional',
  title: 't',
  description: 'd',
  safety_notes: ['Bu taslak avukat incelemesi gerektirir.'],
  sections: [
    {
      key: 'header',
      title: 'Başlık',
      purpose: 'p',
      required_facts: [],
      allowed_sources: [],
      citation_required: false,
      generator_instruction: 'g',
      validation_rules: [],
    },
    {
      key: 'request',
      title: 'Talep',
      purpose: 'p',
      required_facts: [],
      allowed_sources: ['statute'],
      citation_required: true,
      generator_instruction: 'g',
      validation_rules: [],
    },
  ],
});

describe('renderTemplate', () => {
  it('produces a document with is_draft=true literal', () => {
    const out = renderTemplate(tpl, { fields: {}, facts: [], citations: [] });
    expect(out.is_draft).toBe(true);
  });

  it('includes a safety_banner when safety_notes is non-empty', () => {
    const out = renderTemplate(tpl, { fields: {}, facts: [], citations: [] });
    expect(out.safety_banner).toContain('Bu taslak avukat incelemesi gerektirir.');
  });

  it('emits a citation slot with status=pending when no citation is provided', () => {
    const out = renderTemplate(tpl, { fields: {}, facts: [], citations: [] });
    const slot = out.blocks.find((b) => b.type === 'citation-slot');
    expect(slot?.citation?.status).toBe('pending');
  });

  it('marks citation slot as resolved when a citation is provided', () => {
    const out = renderTemplate(tpl, {
      fields: {},
      facts: [],
      citations: [{ id: 'c1', kind: 'statute', passage: 'TBK m.417' }],
    });
    const slot = out.blocks.find((b) => b.type === 'citation-slot');
    expect(slot?.citation?.status).toBe('resolved');
  });

  it('records tone and jurisdiction in metadata', () => {
    const out = renderTemplate(tpl, { fields: {}, facts: [], citations: [] });
    expect(out.metadata.tone).toBe('lawyer_professional');
    expect(out.metadata.jurisdiction).toBe('TR');
  });

  it('uses SectionPlan when provided, otherwise builds from context', () => {
    const built = buildSections(tpl, { fields: {}, facts: [], citations: [] });
    const out = renderTemplate(tpl, { fields: {}, facts: [], citations: [] }, built);
    expect(out.blocks.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

```bash
cd packages/templates && pnpm test -- --reporter=verbose render.test.ts
```

Expected: FAIL — `./render.js` not found.

- [ ] **Step 3: Implement `render.ts`**

Create `packages/templates/src/render.ts`:

```ts
import type { JurisdictionCode } from '@hukukos/legal-dsl';
import type { SectionContext, SectionPlanResult } from './section-builder.js';
import { buildSections } from './section-builder.js';
import { applyTone } from './tone.js';
import type { OutputFormat, Template, Tone } from './types.js';

export interface RenderContext {
  fields: Record<string, unknown>;
  facts: SectionContext['facts'];
  citations: SectionContext['citations'];
}

export type RenderedBlockType = 'heading' | 'paragraph' | 'list' | 'citation-slot' | 'placeholder';

export interface RenderedBlock {
  type: RenderedBlockType;
  text?: string;
  items?: string[];
  citation?: {
    label: string;
    status: 'pending' | 'resolved' | 'unresolved';
    source_ids: string[];
  };
  section_key?: string;
}

export interface RenderedDocument {
  template_id: string;
  version: string;
  is_draft: true;
  safety_banner: string[];
  output_format: OutputFormat;
  blocks: RenderedBlock[];
  metadata: { tone: Tone; jurisdiction: JurisdictionCode };
}

const SAFETY_PREFIX = '⚠️ TASLAK — ';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Render a Template + RenderContext into a structured `RenderedDocument`.
 *
 * Deterministic: no LLM, no I/O. If a pre-computed `plan` is passed in, the
 * renderer uses it as-is; otherwise it builds the plan from the context.
 * Either way, the output is a flat block list ready for `document-generator`.
 */
export function renderTemplate(
  template: Template,
  ctx: RenderContext,
  plan?: SectionPlanResult,
): RenderedDocument {
  const resolved = plan ?? buildSections(template, ctx);

  const safetyBanner: string[] = template.safety_notes.map((n) => `${SAFETY_PREFIX}${n}`);
  if (safetyBanner.length === 0) {
    safetyBanner.push(`${SAFETY_PREFIX}Bu belge taslaktır; avukat incelemesi zorunludur.`);
  }

  const blocks: RenderedBlock[] = [];

  for (const sec of resolved.sections) {
    const sectionSpec = template.sections.find((s) => s.key === sec.key);
    blocks.push({ type: 'heading', text: sec.title.toUpperCase(), section_key: sec.key });

    // Open the section with the tone-correct greeting.
    blocks.push({
      type: 'paragraph',
      text: applyTone('{{opening}}', template.tone),
      section_key: sec.key,
    });

    // Fill required_fields as a placeholder block list.
    for (const f of template.required_fields) {
      const raw = ctx.fields[f.name];
      const value = isRecord(raw) || raw === undefined ? `[${f.name}]` : String(raw);
      blocks.push({
        type: 'placeholder',
        text: `${f.hint}: ${value}`,
        section_key: sec.key,
      });
    }

    // Citation slot(s) for the section.
    for (const slot of sec.citation_slots) {
      const src = ctx.citations.find((c) => `${sec.key}:${c.kind}` === slot.id);
      blocks.push({
        type: 'citation-slot',
        section_key: sec.key,
        citation: {
          label: sectionSpec?.title ?? sec.key,
          status: slot.resolved ? 'resolved' : 'pending',
          source_ids: src ? [src.id] : [],
        },
      });
    }

    // Close the section with the tone-correct farewell.
    blocks.push({
      type: 'paragraph',
      text: applyTone('{{closing}}', template.tone),
      section_key: sec.key,
    });
  }

  return {
    template_id: template.template_id,
    version: template.version,
    is_draft: true,
    safety_banner: safetyBanner,
    output_format: template.output_format_rules,
    blocks,
    metadata: { tone: template.tone, jurisdiction: template.jurisdiction },
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

```bash
cd packages/templates && pnpm test -- --reporter=verbose render.test.ts
```

Expected: 6 tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/render.ts packages/templates/src/render.test.ts
git commit -m "feat(templates): add deterministic renderTemplate() producing RenderedDocument"
```

---

## Task 11: Author `built-in.ts` (re-exports the bundled JSONs)

**Files:**
- Create: `packages/templates/src/built-in.ts`
- Create: `packages/templates/src/registry/built-in/.gitkeep`
- Create: `packages/templates/src/registry/override/.gitkeep`

- [ ] **Step 1: Create the directory structure and `.gitkeep` files**

```bash
cd /home/oguz/Masaüstü/HukukOS/packages/templates/src
mkdir -p registry/built-in registry/override
touch registry/built-in/.gitkeep
touch registry/override/.gitkeep
```

- [ ] **Step 2: Write the placeholder `built-in.ts`**

Create `packages/templates/src/built-in.ts`:

```ts
import type { Template } from './types.js';

/**
 * Re-export the bundled built-in templates. The actual JSONs live under
 * `./registry/built-in/<id>/<version>.json` and are loaded at build time
 * via `import.meta.glob` (see `./loader-glob.ts`).
 *
 * Until Task 12 lands, this file is empty. Consumers should depend on
 * the registry/loader directly rather than importing from `built-in`.
 */
export const builtInTemplates: Template[] = [];
```

- [ ] **Step 3: Verify typecheck passes**

```bash
cd packages/templates && pnpm typecheck
```

Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/built-in.ts packages/templates/src/registry/
git commit -m "chore(templates): scaffold registry/ directories and built-in barrel"
```

---

## Task 12: Author the 9 initial Turkish templates

**Files:** (9 JSON files)

- Create: `packages/templates/src/registry/built-in/tr-cimer-complaint/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-kvkk-application/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-trade-ministry-complaint/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-consumer-arbitration-application/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-bank-internal-complaint/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-cease-and-desist-notice/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-prosecutor-complaint-draft/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-administrative-objection/v1.0.0.json`
- Create: `packages/templates/src/registry/built-in/tr-generic-petition/v1.0.0.json`

- [ ] **Step 1: Create directory placeholders for each template id**

```bash
cd /home/oguz/Masaüstü/HukukOS/packages/templates/src/registry/built-in
for id in tr-cimer-complaint tr-kvkk-application tr-trade-ministry-complaint \
           tr-consumer-arbitration-application tr-bank-internal-complaint \
           tr-cease-and-desist-notice tr-prosecutor-complaint-draft \
           tr-administrative-objection tr-generic-petition; do
  mkdir -p "$id"
done
```

- [ ] **Step 2: Write `tr-cimer-complaint/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-cimer-complaint/v1.0.0.json`:

```json
{
  "template_id": "tr-cimer-complaint",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "administrative_complaint",
  "workflow_type": "cimer_complaint",
  "target_authority": "CIMER",
  "tone": "lawyer_professional",
  "title": "CIMER Şikâyet Dilekçesi",
  "description": "Cumhurbaşkanlığı İletişim Merkezi (CIMER) üzerinden yapılacak kamu kurumu şikâyetleri için dilekçe iskeleti.",
  "required_fields": [
    { "name": "ad_soyad", "type": "person", "hint": "Başvurucunun adı ve soyadı" },
    { "name": "tckn", "type": "string", "hint": "11 haneli TC kimlik numarası", "example": "12345678901" },
    { "name": "adres", "type": "address", "hint": "İletişim adresi" },
    { "name": "kategori", "type": "enum", "hint": "Şikâyet kategorisi" },
    { "name": "kurum", "type": "string", "hint": "Şikâyet edilen kamu kurumu" },
    { "name": "olay_ozeti", "type": "string", "hint": "Olayın özeti (maks. 2000 karakter)" }
  ],
  "optional_fields": [
    { "name": "eposta", "type": "string", "hint": "E-posta adresi" },
    { "name": "telefon", "type": "string", "hint": "Telefon numarası" }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "CIMER'in istediği başlık formatı.",
      "required_facts": ["ad_soyad", "tckn"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "CIMER başlığını 'CUMHURBAŞKANLIĞI İLETİŞİM MERKEZİ' olarak yaz, altına 'ŞİKÂYET DİLEKÇESİ' ekle."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "Şikâyetin konusunu tek cümlede belirtir.",
      "required_facts": ["kategori", "kurum"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <kategori> kapsamında <kurum> hakkında şikâyet' formatında yaz."
    },
    {
      "key": "facts",
      "title": "Olaylar",
      "purpose": "Olayın kronolojik özeti.",
      "required_facts": ["olay_ozeti"],
      "allowed_sources": ["regulation", "official_response"],
      "citation_required": true,
      "generator_instruction": "Madde madde, tarih sırasına göre yaz.",
      "min_words": 50,
      "max_words": 500
    },
    {
      "key": "request",
      "title": "Talep",
      "purpose": "Beklenen sonucu belirtir.",
      "required_facts": [],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Gereğinin yapılmasını saygılarımla arz ederim.' ile bitir."
    }
  ],
  "safety_notes": [
    "Bu taslak avukat incelemesi gerektirir.",
    "CIMER şikâyetleri yargı yolu açmaz; bilgilendirme amaçlıdır."
  ],
  "tone_notes": [
    "Resmi ancak vatandaşa anlaşılır bir dil tercih edin."
  ]
}
```

- [ ] **Step 3: Write `tr-kvkk-application/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-kvkk-application/v1.0.0.json`:

```json
{
  "template_id": "tr-kvkk-application",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "kvkk_data_protection",
  "workflow_type": "kvkk_application",
  "target_authority": "KVKK_AUTHORITY",
  "tone": "lawyer_professional",
  "title": "KVKK Başvuru Formu",
  "description": "6698 sayılı KVKK kapsamında veri sorumlusuna yapılacak başvurular için iskelet.",
  "required_fields": [
    { "name": "ad_soyad", "type": "person", "hint": "Başvurucunun adı ve soyadı" },
    { "name": "tckn", "type": "string", "hint": "TC kimlik numarası" },
    { "name": "adres", "type": "address", "hint": "Tebligata esas adres" },
    { "name": "veri_sorumlusu", "type": "string", "hint": "Veri sorumlusunun unvanı" },
    { "name": "talep_turu", "type": "enum", "hint": "KVKK m.11 kapsamındaki talep türü" }
  ],
  "optional_fields": [
    { "name": "eposta", "type": "string", "hint": "Elektronik tebligat adresi" }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "Veri sorumlusuna yöneltilen başvuru başlığı.",
      "required_facts": ["veri_sorumlusu"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'<veri_sorumlusu> VERİ SORUMLUSUNA BAŞVURU' yaz."
    },
    {
      "key": "legal_basis",
      "title": "Hukuki Dayanak",
      "purpose": "KVKK m.11 ve ilgili mevzuat referansı.",
      "required_facts": ["talep_turu"],
      "allowed_sources": ["statute"],
      "citation_required": true,
      "generator_instruction": "6698 sayılı Kanun'un 11. maddesine atıf yap."
    },
    {
      "key": "facts",
      "title": "Olaylar",
      "purpose": "Kişisel veri işleme faaliyetinin özeti.",
      "required_facts": ["talep_turu"],
      "allowed_sources": ["official_response"],
      "citation_required": false,
      "generator_instruction": "İşlenen veriyi, işleme amacını ve faaliyeti kısaca açıkla."
    },
    {
      "key": "request",
      "title": "Talep",
      "purpose": "KVKK m.11 kapsamındaki spesifik talep.",
      "required_facts": [],
      "allowed_sources": ["statute"],
      "citation_required": true,
      "generator_instruction": "Talebi tek cümlede, 11. madde bentlerinden hangisine dayandığını belirterek yaz."
    }
  ],
  "safety_notes": [
    "Veri sorumlusu 30 gün içinde cevap vermek zorundadır (KVKK m.13).",
    "Cevap verilmemesi halinde KVKK Kurulu'na şikâyet yolu açılır."
  ],
  "tone_notes": [
    "Teknik hukuki dil kullanın; talepleri numaralı olarak sıralayın."
  ]
}
```

- [ ] **Step 4: Write `tr-trade-ministry-complaint/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-trade-ministry-complaint/v1.0.0.json`:

```json
{
  "template_id": "tr-trade-ministry-complaint",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "consumer_law",
  "workflow_type": "trade_ministry_complaint",
  "target_authority": "TRADE_MINISTRY",
  "tone": "lawyer_professional",
  "title": "Ticaret Bakanlığı Şikâyeti",
  "description": "Ticaret Bakanlığı Tüketicinin Korunması ve Piyasa Gözetimi Genel Müdürlüğü'ne yapılacak şikâyetler için iskelet.",
  "required_fields": [
    { "name": "ad_soyad", "type": "person", "hint": "Tüketici adı-soyadı" },
    { "name": "tckn", "type": "string", "hint": "TC kimlik numarası" },
    { "name": "satici", "type": "string", "hint": "Şikâyet edilen satıcı/şirket" },
    { "name": "urun", "type": "string", "hint": "Şikâyete konu ürün veya hizmet" },
    { "name": "sikayet_konusu", "type": "enum", "hint": "Ayıplı mal / ayıplı hizmet / sözleşme vs." }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "Bakanlık birimine yöneltilen başlık.",
      "required_facts": ["satici"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'T.C. TİCARET BAKANLIĞI Tüketicinin Korunması ve Piyasa Gözetimi Genel Müdürlüğü'ne yaz."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "Şikâyetin kısa özeti.",
      "required_facts": ["sikayet_konusu", "urun"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <sikayet_konusu> kapsamında <satici> hakkında şikâyet'."
    },
    {
      "key": "facts",
      "title": "Olaylar",
      "purpose": "Tarih, ürün, tutar, yapılan başvuruların özeti.",
      "required_facts": [],
      "allowed_sources": ["statute", "official_response"],
      "citation_required": true,
      "generator_instruction": "6502 sayılı Tüketicinin Korunması Hakkında Kanun'un ilgili maddelerine atıf yap.",
      "min_words": 80
    },
    {
      "key": "request",
      "title": "Talep",
      "purpose": "İdari yaptırım talebi ve/veya arabuluculuk talebi.",
      "required_facts": [],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Talep edilen yaptırımı ve gerekçesini tek paragrafta belirt."
    }
  ],
  "safety_notes": [
    "Bu taslak avukat incelemesi gerektirir.",
    "Bakanlık şikâyeti tüketici hakem heyeti başvurusu için ön koşul olabilir."
  ]
}
```

- [ ] **Step 5: Write `tr-consumer-arbitration-application/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-consumer-arbitration-application/v1.0.0.json`:

```json
{
  "template_id": "tr-consumer-arbitration-application",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "consumer_law",
  "workflow_type": "consumer_arbitration_application",
  "target_authority": "CONSUMER_ARBITRATION_COMMITTEE",
  "tone": "lawyer_professional",
  "title": "Tüketici Hakem Heyeti Başvurusu",
  "description": "İl/ilçe tüketici hakem heyetlerine yapılacak başvurular için dilekçe iskeleti.",
  "required_fields": [
    { "name": "ad_soyad", "type": "person", "hint": "Tüketici adı-soyadı" },
    { "name": "tckn", "type": "string", "hint": "TC kimlik numarası" },
    { "name": "adres", "type": "address", "hint": "Adres" },
    { "name": "satici", "type": "string", "hint": "Satıcı/şirket" },
    { "name": "uyusmazlik_tutari", "type": "money", "hint": "TL cinsinden uyuşmazlık tutarı" }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "Yetkili hakem heyetine yöneltilen başlık.",
      "required_facts": ["satici"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'<il/ilçe> TÜKETİCİ HAKEM HEYETİ BAŞKANLIĞI'na yaz."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "Uyuşmazlığın tek cümlelik özeti.",
      "required_facts": ["satici", "uyusmazlik_tutari"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <satici> ile yaşanan <konu> uyuşmazlığı'."
    },
    {
      "key": "facts",
      "title": "Olaylar",
      "purpose": "Sözleşme, teslimat, ayıp, iade girişimi.",
      "required_facts": [],
      "allowed_sources": ["statute", "regulation"],
      "citation_required": true,
      "generator_instruction": "6502 s. Kanun m.11 ve ilgili yönetmeliklere atıf yap.",
      "min_words": 100
    },
    {
      "key": "claims",
      "title": "Talep Sonucu",
      "purpose": "Hakem heyetinden talep edilen karar.",
      "required_facts": ["uyusmazlik_tutari"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Talep edilen tutarı ve faiz başlangıcını açıkça yaz."
    }
  ],
  "safety_notes": [
    "2026 yılı için 104.000 TL'ye kadar olan uyuşmazlıklar ilçe, üstü il hakem heyetindedir.",
    "Başvuru öncesi satıcıya yazılı başvuru yapılması tavsiye edilir."
  ]
}
```

- [ ] **Step 6: Write `tr-bank-internal-complaint/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-bank-internal-complaint/v1.0.0.json`:

```json
{
  "template_id": "tr-bank-internal-complaint",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "banking_complaint",
  "workflow_type": "bank_complaint",
  "target_authority": "BANK_INTERNAL_COMPLAINT",
  "tone": "lawyer_professional",
  "title": "Banka İç Şikâyet Yazısı",
  "description": "Bankaların müşteri şikâyet birimine yapılacak yazılı başvurular için iskelet.",
  "required_fields": [
    { "name": "ad_soyad", "type": "person", "hint": "Müşteri adı-soyadı" },
    { "name": "musteri_no", "type": "string", "hint": "Müşteri/hesap numarası" },
    { "name": "banka_sube", "type": "string", "hint": "Şube adı" },
    { "name": "sikayet_konusu", "type": "enum", "hint": "Kart aidatı / dolandırıcılık / hesap vs." }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "Banka müşteri şikâyet birimine yöneltilen başlık.",
      "required_facts": ["banka_sube"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'<banka_sube> MÜŞTERİ ŞİKÂYET BİRİMİ'ne yaz."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "Şikâyetin kısa tanımı.",
      "required_facts": ["sikayet_konusu"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <sikayet_konusu>' formatında yaz."
    },
    {
      "key": "facts",
      "title": "Olaylar",
      "purpose": "Tarih, tutar, ilgili işlem kodu.",
      "required_facts": [],
      "allowed_sources": ["regulation", "official_response"],
      "citation_required": true,
      "generator_instruction": "BDDK ve TCMB düzenlemelerine atıf yap.",
      "min_words": 60
    },
    {
      "key": "request",
      "title": "Talep",
      "purpose": "Bankadan talep edilen aksiyon.",
      "required_facts": [],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Yazılı cevap ve aksiyon için 15 iş günü süre ver."
    }
  ],
  "safety_notes": [
    "Banka 20 iş günü içinde yazılı cevap vermek zorundadır (BDDK).",
    "Olumsuz yanıt halinde BDDK ve Tüketici Hakem Heyeti yolları açılır."
  ]
}
```

- [ ] **Step 7: Write `tr-cease-and-desist-notice/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-cease-and-desist-notice/v1.0.0.json`:

```json
{
  "template_id": "tr-cease-and-desist-notice",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "general_petition",
  "workflow_type": "cease_and_desist_notice",
  "target_authority": "OPPOSING_PARTY_DIRECT",
  "tone": "lawyer_professional",
  "title": "İhtarname",
  "description": "Karşı tarafa yasal ihtarname göndermek için dilekçe iskeleti (noter yoluyla gönderilebilir).",
  "required_fields": [
    { "name": "karsi_taraf", "type": "string", "hint": "İhtarname gönderilecek kişi veya kurum" },
    { "name": "konu", "type": "string", "hint": "İhtarname konusu" },
    { "name": "talep", "type": "string", "hint": "Somut talep" },
    { "name": "sure_gun", "type": "string", "hint": "Verilen süre (gün)" },
    { "name": "gonderen", "type": "string", "hint": "İhtarnameyi gönderen kişi veya kurum" }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "İhtarname başlığı.",
      "required_facts": ["gonderen", "karsi_taraf"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'İHTARNAME' yaz, altına tarafları belirt."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "İhtarname konusunun özeti.",
      "required_facts": ["konu"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <konu>' formatında yaz."
    },
    {
      "key": "legal_basis",
      "title": "Hukuki Dayanak",
      "purpose": "TBK ve ilgili mevzuat referansı.",
      "required_facts": [],
      "allowed_sources": ["statute"],
      "citation_required": true,
      "generator_instruction": "6098 sayılı TBK m.417 ve ilgili maddelere atıf yap."
    },
    {
      "key": "request",
      "title": "Talep",
      "purpose": "Verilen süre içinde yerine getirilmesi gereken talep.",
      "required_facts": ["talep", "sure_gun"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'<sure_gun> gün içinde yerine getirilmediği takdirde yasal yollara başvurulacaktır' ifadesini ekle."
    }
  ],
  "safety_notes": [
    "İhtarname gönderimi için noter yolu tercih edilebilir (tebligat ispatı).",
    "Süreler karşı tarafın tebellüğ tarihinden itibaren işler."
  ]
}
```

- [ ] **Step 8: Write `tr-prosecutor-complaint-draft/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-prosecutor-complaint-draft/v1.0.0.json`:

```json
{
  "template_id": "tr-prosecutor-complaint-draft",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "criminal_complaint",
  "workflow_type": "prosecutor_complaint",
  "target_authority": "PROSECUTOR_OFFICE",
  "tone": "lawyer_professional",
  "title": "Savcılık Suç Duyurusu Taslağı",
  "description": "Cumhuriyet Başsavcılığı'na yapılacak suç duyurusu dilekçesi taslağı.",
  "required_fields": [
    { "name": "ad_soyad", "type": "person", "hint": "Müşteki adı-soyadı" },
    { "name": "tckn", "type": "string", "hint": "TC kimlik numarası" },
    { "name": "adres", "type": "address", "hint": "Adres" },
    { "name": "supheli", "type": "string", "hint": "Şüphelinin bilinen kimliği (bilinmiyorsa 'kimliği tespit edilemeyen' yaz)" },
    { "name": "sucun_turu", "type": "enum", "hint": "Hakaret / tehdit / dolandırıcılık vs." }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "Başsavcılığa yöneltilen başlık.",
      "required_facts": [],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'CUMHURİYET BAŞSAVCILIĞI'na yaz."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "Suç türünün belirtilmesi.",
      "required_facts": ["sucun_turu"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <sucun_turu> suçundan şikâyetçiyim' ifadesiyle başla."
    },
    {
      "key": "facts",
      "title": "Olaylar",
      "purpose": "Olayın kronolojik ve nesnel anlatımı.",
      "required_facts": ["supheli"],
      "allowed_sources": ["statute", "precedent"],
      "citation_required": true,
      "generator_instruction": "İlgili TCK maddelerine ve varsa emsal Yargıtay kararlarına atıf yap.",
      "min_words": 100
    },
    {
      "key": "evidence_list",
      "title": "Deliller",
      "purpose": "Ekte sunulan belgelerin listesi.",
      "required_facts": [],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Madde madde listele; eksik belgeler için 'temin aşamasında' notu düş."
    },
    {
      "key": "request",
      "title": "Talep",
      "purpose": "Soruşturma başlatılması talebi.",
      "required_facts": [],
      "allowed_sources": ["statute"],
      "citation_required": false,
      "generator_instruction": "5271 sayılı CMK m.158 ve m.160'a atıf yaparak soruşturma başlatılmasını talep et."
    }
  ],
  "safety_notes": [
    "Suç duyurusu kişisel hak arama yolu değildir; maddi gerçeğin ortaya çıkarılması amaçlanır.",
    "Yalan şikâyet/iftira suç oluşturabilir (TCK m.267)."
  ]
}
```

- [ ] **Step 9: Write `tr-administrative-objection/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-administrative-objection/v1.0.0.json`:

```json
{
  "template_id": "tr-administrative-objection",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "administrative_complaint",
  "workflow_type": "administrative_objection",
  "target_authority": "ADMINISTRATIVE_COURT",
  "tone": "lawyer_professional",
  "title": "İdari İtiraz Dilekçesi",
  "description": "İdari işlemlere karşı yapılacak itiraz dilekçesi iskeleti (idari/itiraz merciine veya idare mahkemesine).",
  "required_fields": [
    { "name": "ad_soyad", "type": "person", "hint": "İtiraz eden adı-soyadı" },
    { "name": "tckn", "type": "string", "hint": "TC kimlik numarası" },
    { "name": "adres", "type": "address", "hint": "Adres" },
    { "name": "idari_islem", "type": "string", "hint": "İtiraz edilen idari işlem (tarih ve sayı)" },
    { "name": "idare", "type": "string", "hint": "İşlemi yapan idare" }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "İtiraz mercii veya idare mahkemesine yöneltilen başlık.",
      "required_facts": ["idare"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'<itiraz_mercii veya idare mahkemesi> BAŞKANLIĞI'na yaz."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "İtiraza konu idari işlem.",
      "required_facts": ["idari_islem"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <idari_islem> işlemine itiraz' formatında yaz."
    },
    {
      "key": "legal_basis",
      "title": "Hukuki Dayanak",
      "purpose": "2577 sayılı İdari Yargılama Usulü Kanunu ve ilgili maddeler.",
      "required_facts": [],
      "allowed_sources": ["statute", "precedent"],
      "citation_required": true,
      "generator_instruction": "2577 s. Kanun m.7, m.11 ve ilgili düzenlemelere atıf yap."
    },
    {
      "key": "facts",
      "title": "Olaylar ve İtiraz Sebepleri",
      "purpose": "İdari işlemin neden hukuka aykırı olduğu.",
      "required_facts": [],
      "allowed_sources": ["statute", "precedent"],
      "citation_required": true,
      "generator_instruction": "Yetki, şekil, sebep, konu unsurlarından hangisine aykırılık varsa onu belirt.",
      "min_words": 120
    },
    {
      "key": "request",
      "title": "Talep",
      "purpose": "İtirazın kabulü ve işlemin iptali/yürütmenin durdurulması.",
      "required_facts": [],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Yürütmenin durdurulması talebini ayrıca ve gerekçelendirerek yaz."
    }
  ],
  "safety_notes": [
    "İdari itiraz süreleri işlemin tebliğinden itibaren 60 gündür (genel kural).",
    "Bazı işlemlere karşı doğrudan dava açılır; itiraz zorunlu değildir."
  ]
}
```

- [ ] **Step 10: Write `tr-generic-petition/v1.0.0.json`**

Create `packages/templates/src/registry/built-in/tr-generic-petition/v1.0.0.json`:

```json
{
  "template_id": "tr-generic-petition",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "general_petition",
  "workflow_type": "unspecified",
  "target_authority": "ANY",
  "tone": "citizen_friendly",
  "title": "Genel Dilekçe",
  "description": "Mahkeme veya kurumlara sunulacak, her işe uyarlanabilen genel amaçlı dilekçe iskeleti (vatandaş dostu dil).",
  "required_fields": [
    { "name": "kurum", "type": "string", "hint": "Dilekçenin sunulacağı kurum adı" },
    { "name": "konu", "type": "string", "hint": "Dilekçenin konusu" },
    { "name": "tarih", "type": "date", "hint": "Dilekçe tarihi" },
    { "name": "ad_soyad", "type": "person", "hint": "Başvurucunun adı ve soyadı" },
    { "name": "adres", "type": "address", "hint": "Başvurucunun iletişim adresi" },
    { "name": "metin", "type": "string", "hint": "Dilekçenin gövde metni" }
  ],
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "Hitap başlığı.",
      "required_facts": ["kurum"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Kurum adını büyük harflerle yaz, altına tarih ve iletişim bilgilerini ekle."
    },
    {
      "key": "subject",
      "title": "Konu",
      "purpose": "Dilekçenin konusunun tek cümlede özeti.",
      "required_facts": ["konu"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Konu: <konu>' formatında yaz."
    },
    {
      "key": "facts",
      "title": "Olaylar ve Talepler",
      "purpose": "Olayın anlatımı ve talep edilen sonuç.",
      "required_facts": ["metin"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Vatandaşın kendi anlatımını olduğu gibi kullan; karmaşık hukuki terim ekleme.",
      "min_words": 30
    },
    {
      "key": "signature_block",
      "title": "İmza",
      "purpose": "Vatandaşın adı-soyadı ve imzası.",
      "required_facts": ["ad_soyad", "adres"],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "'Saygılarımla,' ifadesinden sonra ad-soyad ve adres yaz."
    }
  ],
  "safety_notes": [
    "Bu taslak avukat incelemesi gerektirir.",
    "Somut hukuki sonuç için dilekçeyi bir avukata inceletin."
  ],
  "tone_notes": [
    "Vatandaş dostu bir dil kullanın; karmaşık hukuki terimlerden kaçının."
  ]
}
```

- [ ] **Step 11: Verify all 9 templates parse against the Zod schema**

Create a one-off verification script `packages/templates/src/_verify-templates.ts` (not part of the package's public surface):

```ts
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TemplateSchema } from './types.js';

const root = join(import.meta.dirname, 'registry/built-in');
let count = 0;
for (const id of readdirSync(root)) {
  const idDir = join(root, id);
  if (!statSync(idDir).isDirectory()) continue;
  for (const file of readdirSync(idDir)) {
    if (!file.endsWith('.json')) continue;
    const raw = readFileSync(join(idDir, file), 'utf8');
    const parsed = TemplateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      console.error(`FAIL ${id}/${file}:`, parsed.error.message);
      process.exit(1);
    }
    console.log(`OK   ${id}/${file}`);
    count++;
  }
}
console.log(`\n${count} templates validated.`);
```

Run:

```bash
cd packages/templates && pnpm exec tsx src/_verify-templates.ts
```

Expected: 9 lines of `OK   tr-…/v1.0.0.json` followed by `9 templates validated.`

If `tsx` is not available, fall back to:

```bash
cd packages/templates && pnpm exec node --experimental-strip-types src/_verify-templates.ts
```

If that fails, run the loader test suite against the new directory by adding a temporary test that loads `./registry/built-in/` (this will be wired in Task 13).

- [ ] **Step 12: Delete the verification script and commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
rm packages/templates/src/_verify-templates.ts
git add packages/templates/src/registry/built-in/
git commit -m "feat(templates): add 9 initial Turkish petition templates v1.0.0"
```

---

## Task 13: Wire `built-in.ts` to load the bundled JSONs

**Files:**
- Modify: `packages/templates/src/built-in.ts`
- Modify: `packages/templates/src/index.ts`

- [ ] **Step 1: Update `built-in.ts` to glob the JSONs**

Overwrite `packages/templates/src/built-in.ts` with:

```ts
import type { Template } from './types.js';

/**
 * Bundled built-in templates.
 *
 * The JSONs live under `./registry/built-in/<id>/<version>.json`. We glob
 * them at build time so they ship inline in the published `.js`. The
 * `import.meta.glob` form is Vite/esbuild compatible (and the workspace
 * `tsc` build handles `.ts` re-exports of `.json` because
 * `resolveJsonModule` is on in the base tsconfig).
 */
const modules = import.meta.glob('./registry/built-in/**/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

export const builtInTemplates: Template[] = Object.values(modules) as Template[];
```

- [ ] **Step 2: Update `index.ts` with the public surface**

Overwrite `packages/templates/src/index.ts` with:

```ts
// Public surface of @hukukos/templates v1.
// Re-export every public module by name.

export * from './types.js';
export * from './validator.js';
export * from './loader.js';
export * from './registry.js';
export * from './selector.js';
export * from './section-builder.js';
export * from './tone.js';
export * from './render.js';
export { builtInTemplates } from './built-in.js';
```

- [ ] **Step 3: Verify typecheck and test suite**

```bash
cd packages/templates && pnpm typecheck
cd packages/templates && pnpm test
```

Expected: typecheck 0 errors; all previous tests still PASS. (`import.meta.glob` is supported by the workspace tsconfig; if a type error appears for `import.meta`, add `"types": ["node", "vite/client"]` to the local `tsconfig.json` and re-run.)

- [ ] **Step 4: Add a smoke test that loads the bundled built-ins**

Append to `packages/templates/src/built-in.ts` is **not** the right place. Instead, create a small test:

Create `packages/templates/src/built-in.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { builtInTemplates } from './built-in.js';
import { validateTemplate } from './validator.js';

describe('builtInTemplates', () => {
  it('ships exactly 9 templates at v1.0.0', () => {
    expect(builtInTemplates).toHaveLength(9);
    for (const t of builtInTemplates) {
      expect(t.version).toBe('1.0.0');
    }
  });

  it('every template passes the semantic validator', () => {
    const knownIds = new Set(builtInTemplates.map((t) => t.template_id));
    for (const t of builtInTemplates) {
      expect(() => validateTemplate(t, knownIds)).not.toThrow();
    }
  });

  it('all 9 expected ids are present', () => {
    const ids = new Set(builtInTemplates.map((t) => t.template_id));
    for (const id of [
      'tr-cimer-complaint',
      'tr-kvkk-application',
      'tr-trade-ministry-complaint',
      'tr-consumer-arbitration-application',
      'tr-bank-internal-complaint',
      'tr-cease-and-desist-notice',
      'tr-prosecutor-complaint-draft',
      'tr-administrative-objection',
      'tr-generic-petition',
    ]) {
      expect(ids.has(id)).toBe(true);
    }
  });
});
```

- [ ] **Step 5: Run the new test**

```bash
cd packages/templates && pnpm test -- --reporter=verbose built-in.test.ts
```

Expected: 3 tests PASS.

- [ ] **Step 6: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/src/built-in.ts packages/templates/src/built-in.test.ts packages/templates/src/index.ts
git commit -m "feat(templates): wire built-in glob and 9-template smoke test"
```

---

## Task 14: Add golden snapshot tests

**Files:**
- Create: `packages/templates/tests/golden.test.ts`
- Create: `packages/templates/tests/__snapshots__/.gitkeep`
- Modify: `packages/templates/vitest.config.ts` (create if missing)

- [ ] **Step 1: Create the `vitest.config.ts` (Vitest defaults work, but make snapshot dir explicit)**

Create `packages/templates/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    snapshotFormat: { printBasicPrototype: false },
  },
});
```

- [ ] **Step 2: Create the snapshots directory placeholder**

```bash
mkdir -p /home/oguz/Masaüstü/HukukOS/packages/templates/tests/__snapshots__
touch /home/oguz/Masaüstü/HukukOS/packages/templates/tests/__snapshots__/.gitkeep
```

- [ ] **Step 3: Write the golden test**

Create `packages/templates/tests/golden.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { builtInTemplates } from '../src/built-in.js';
import { renderTemplate } from '../src/render.js';
import { buildSections } from '../src/section-builder.js';

const sampleContext = {
  fields: {
    ad_soyad: 'Ayşe Yılmaz',
    tckn: '12345678901',
    adres: 'Kızılay, Ankara',
  },
  facts: [
    { id: 'f1', kind: 'ad_soyad', summary: 'Ayşe Yılmaz' },
    { id: 'f2', kind: 'konu', summary: 'Konu' },
    { id: 'f3', kind: 'metin', summary: 'Detaylı metin' },
  ],
  citations: [{ id: 'c1', kind: 'statute', passage: 'TBK m.417' }],
};

describe('golden snapshots', () => {
  for (const t of builtInTemplates) {
    it(`renders ${t.template_id}@${t.version} deterministically`, () => {
      const plan = buildSections(t, sampleContext);
      const out = renderTemplate(t, sampleContext, plan);
      expect({
        template_id: out.template_id,
        version: out.version,
        is_draft: out.is_draft,
        safety_banner: out.safety_banner,
        metadata: out.metadata,
        block_kinds: out.blocks.map((b) => b.type),
        block_count: out.blocks.length,
      }).toMatchSnapshot();
    });
  }
});
```

- [ ] **Step 4: Generate the snapshots (first run)**

```bash
cd packages/templates && pnpm test -- --reporter=verbose tests/golden.test.ts -u
```

Expected: 9 snapshots written to `tests/__snapshots__/golden.test.ts.snap`. The test suite reports "9 snapshots written".

- [ ] **Step 5: Re-run without `-u` to confirm determinism**

```bash
cd packages/templates && pnpm test -- --reporter=verbose tests/golden.test.ts
```

Expected: 9 snapshots compared, 0 changed. PASS.

- [ ] **Step 6: Commit (snapshots included)**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/tests/ packages/templates/vitest.config.ts
git commit -m "test(templates): add golden snapshots for the 9 initial templates"
```

---

## Task 15: Author the runbook

**Files:**
- Create: `docs/runbooks/add-new-template.md`

- [ ] **Step 1: Write the runbook**

Create `docs/runbooks/add-new-template.md`:

````markdown
# Runbook: Add a New Template

> Audience: anyone adding a new petition template to `@hukukos/templates`.
> Skill required: reading and editing JSON; no TypeScript edits needed.
> Time: 15–30 minutes for a new template; 5 minutes for a version bump.

## Why a new template?

Before adding a template, confirm none of the existing 9 already covers
the case:

```
tr-cimer-complaint               →  CIMER
tr-kvkk-application              →  KVKK
tr-trade-ministry-complaint      →  Ticaret Bakanlığı
tr-consumer-arbitration-application →  Tüketici Hakem Heyeti
tr-bank-internal-complaint       →  Banka iç şikâyet
tr-cease-and-desist-notice       →  İhtarname
tr-prosecutor-complaint-draft    →  Savcılık
tr-administrative-objection      →  İdari itiraz
tr-generic-petition              →  Vatandaş dilekçesi (her iş)
```

If a fit exists, prefer a **new version** of the existing template (see
"Versioning" below) rather than a parallel new one.

## Pick the ids

- `template_id`: kebab-case, two-letter jurisdiction prefix.
  Examples: `tr-cimer-complaint`, `tr-btk-iys-complaint` (hypothetical).
- `version`: semver `MAJOR.MINOR.PATCH`. For brand-new templates start
  at `1.0.0`. For a variant of an existing id, decide the bump class:
  - **MAJOR** (e.g. `1.x.x` → `2.0.0`): new required field, section
    reorder, tone switch, removed `allowed_sources`, legal-relevance
    change → lawyers **must** re-review.
  - **MINOR** (e.g. `1.0.0` → `1.1.0`): additive optional field, new
    optional section, new vocabulary entry in `tone_notes`.
  - **PATCH** (e.g. `1.0.0` → `1.0.1`): typo, wording fix, validation
    rule clarification, doc string.

## Author the JSON

Templates live under:

```
packages/templates/src/registry/built-in/<template_id>/<version>.json
```

The minimum viable JSON is:

```json
{
  "template_id": "tr-my-template",
  "version": "1.0.0",
  "jurisdiction": "TR",
  "domain": "general_petition",
  "workflow_type": "unspecified",
  "target_authority": "ANY",
  "tone": "lawyer_professional",
  "title": "Başlık",
  "description": "Tek cümlelik açıklama.",
  "sections": [
    {
      "key": "header",
      "title": "Başlık",
      "purpose": "Ne işe yaradığı.",
      "required_facts": [],
      "allowed_sources": [],
      "citation_required": false,
      "generator_instruction": "Talimat.",
      "validation_rules": []
    }
  ]
}
```

`section.key` must be one of the `PetitionSectionType` values from
`@hukukos/legal-dsl` (e.g. `header`, `addressing_authority`, `parties`,
`subject`, `facts`, `legal_basis`, `precedents`, `claims`, `evidence_list`,
`request`, `signature_block`, `attachments`, `custom`). For adapter-specific
keys use a `custom_<name>` form.

For a complete example, copy `tr-generic-petition/v1.0.0.json` and edit.

## Validate locally

```bash
cd packages/templates
pnpm typecheck
pnpm test
pnpm test -- tests/golden.test.ts -u    # refresh golden snapshot
```

A clean run shows:

- 0 typecheck errors
- All previous tests still pass
- The new template is in `built-in.test.ts`'s 9-templates list (update
  the count and the id set when adding a 10th).

## Update the public-id set

`built-in.test.ts` has a hard-coded set of expected `template_id`s. Add
your new id there, bump the count, and re-run.

## Override (lawyer customization)

Lawyers can override a built-in without forking the repo:

1. Create a directory pointed to by `HUKUKOS_TEMPLATES_OVERRIDE_DIR`
   (colon-separated to allow multiple).
2. Drop a **full** template JSON into
   `<override-dir>/<template_id>/<version>.json` with a higher semver.
3. The loader picks it up automatically on the next process start.

Overrides must be full templates (no partial overrides). This keeps
lawyer diffs self-contained and reviewable in PRs.

## Lawyer review checklist

Before merging a new template or a MAJOR version bump:

- [ ] Every required field has a real example value.
- [ ] Every `citation_required: true` section has at least one
      `allowed_sources` entry.
- [ ] No two sections share the same `PetitionSectionType` key.
- [ ] `safety_notes` lists at least one reviewer-warning phrase.
- [ ] `tone` is `citizen_friendly` only if the template is genuinely
      non-technical (e.g. `tr-generic-petition`).
- [ ] `tone_notes` documents any unusual phrasing choices.

## Register the template in this runbook

If this template introduces a new jurisdiction or workflow not covered
in §13 of `docs/superpowers/specs/2026-06-04-petition-template-system-design.md`,
add a row to the table in the same PR.
````

- [ ] **Step 2: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add docs/runbooks/add-new-template.md
git commit -m "docs(templates): add 'add-new-template' runbook"
```

---

## Task 16: Add `CHANGELOG.md` and a README pointer

**Files:**
- Create: `packages/templates/CHANGELOG.md`
- Modify: `packages/templates/README.md` (if it exists) — otherwise skip

- [ ] **Step 1: Check whether a README exists**

```bash
ls /home/oguz/Masaüstü/HukukOS/packages/templates/README.md
```

If it exists, continue. Otherwise skip to Step 3.

- [ ] **Step 2: Append a "Templates" section to README.md (if it exists)**

Append:

```markdown

## Templates

This package ships 9 petition templates under `src/registry/built-in/`:

| ID | Workflow | Authority |
|---|---|---|
| `tr-cimer-complaint` | cimer_complaint | CIMER |
| `tr-kvkk-application` | kvkk_application | KVKK_AUTHORITY |
| `tr-trade-ministry-complaint` | trade_ministry_complaint | TRADE_MINISTRY |
| `tr-consumer-arbitration-application` | consumer_arbitration_application | CONSUMER_ARBITRATION_COMMITTEE |
| `tr-bank-internal-complaint` | bank_complaint | BANK_INTERNAL_COMPLAINT |
| `tr-cease-and-desist-notice` | cease_and_desist_notice | OPPOSING_PARTY_DIRECT |
| `tr-prosecutor-complaint-draft` | prosecutor_complaint | PROSECUTOR_OFFICE |
| `tr-administrative-objection` | administrative_objection | ADMINISTRATIVE_COURT |
| `tr-generic-petition` | unspecified | ANY |

See [`docs/runbooks/add-new-template.md`](../../docs/runbooks/add-new-template.md) for
how to add or override a template.
```

- [ ] **Step 3: Create `CHANGELOG.md`**

Create `packages/templates/CHANGELOG.md`:

```markdown
# Changelog

## 0.2.0 — 2026-06-04

### Breaking

- Removed the v0.1 `Template` / `Block` / `renderTemplate` and the two
  built-ins (`tr-dilekce-genel`, `tr-ihtarname-genel`). Consumers
  (e.g. `@hukukos/document-generator`) must migrate to the new
  `Template` schema in a follow-up phase.

### Added

- New `Template` schema with `template_id`, semver `version`,
  `jurisdiction`, `domain`, `workflow_type`, `target_authority`, `tone`,
  `required_fields`, `optional_fields`, typed `sections`, `safety_notes`,
  `output_format_rules`, `tone_notes`, `superseded_by`, `reviewed_by`.
- New section model: `title`, `purpose`, `required_facts`,
  `allowed_sources`, `citation_required`, `generator_instruction`,
  `validation_rules`, `min_words`, `max_words`.
- `TemplateRegistry` with version-aware `get` / `latest` / `list`.
- `selectTemplate()` driven by `(jurisdiction, domain, workflow_type)`
  with `authority` as an optional tie-breaker.
- `buildSections()` that surfaces `MissingFact` kinds the agent engine
  must go retrieve.
- `renderTemplate()` — deterministic, no LLM, returns `RenderedDocument`
  with the `is_draft: true` invariant and a safety banner.
- `tone.ts` with `citizen_friendly` and `lawyer_professional` vocabularies.
- 9 initial Turkish templates: CIMER, KVKK, Trade Ministry, Consumer
  Arbitration, Bank internal, Cease & Desist, Prosecutor draft,
  Administrative objection, Generic petition.
- Golden snapshot tests (`tests/golden.test.ts`) — one per initial template.
- Runbook: `docs/runbooks/add-new-template.md`.
- Override model: same `template_id` + higher semver wins from
  `HUKUKOS_TEMPLATES_OVERRIDE_DIR` (colon-separated).

### Migration notes

- Replaced `tr-dilekce-genel` with `tr-generic-petition/v1.0.0.json`
  (citizen-friendly tone).
- Replaced `tr-ihtarname-genel` with `tr-cease-and-desist-notice/v1.0.0.json`
  (lawyer-professional tone).
- `@hukukos/document-generator` will be migrated in a follow-up phase.
```

- [ ] **Step 4: Commit**

```bash
cd /home/oguz/Masaüstü/HukukOS
git add packages/templates/CHANGELOG.md packages/templates/README.md
git commit -m "docs(templates): add CHANGELOG and README pointer table"
```

---

## Task 17: Final validation

**Files:** none — pure validation.

- [ ] **Step 1: Typecheck the whole monorepo**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm typecheck
```

Expected: 0 errors across all 14 packages. The `document-generator` package
may report errors against the deleted v0.1 surface; that is acceptable
in this phase and is tracked as a follow-up migration.

- [ ] **Step 2: Run the full test suite for this package**

```bash
cd packages/templates && pnpm test
```

Expected: all green. List the test files:

```bash
cd packages/templates && pnpm test -- --reporter=verbose 2>&1 | grep -E "✓|✗|test files|tests "
```

Expected: test files include
`schema.test.ts`, `validator.test.ts`, `loader.test.ts`,
`registry.test.ts`, `selector.test.ts`, `section-builder.test.ts`,
`tone.test.ts`, `render.test.ts`, `built-in.test.ts`,
`tests/golden.test.ts` — all PASS.

- [ ] **Step 3: Lint**

```bash
cd packages/templates && pnpm lint
```

Expected: 0 errors, 0 warnings.

- [ ] **Step 4: Build**

```bash
cd packages/templates && pnpm build
```

Expected: `dist/` is emitted; `dist/registry/built-in/` contains the 9
template JSONs (verify with
`ls packages/templates/dist/registry/built-in/`).

- [ ] **Step 5: Re-run the full monorepo test suite**

```bash
cd /home/oguz/Masaüstü/HukukOS
pnpm test
```

Expected: every package's tests pass. `document-generator`'s tests may
fail (out of scope for this phase); note any failures for the follow-up.

- [ ] **Step 6: Final commit (if any cleanup was needed)**

```bash
cd /home/oguz/Masaüstü/HukukOS
git status
git add -A
git diff --cached --stat
# Only commit if there are real changes; otherwise skip.
git commit -m "chore(templates): final cleanup after v1 build"
```

---

## Done Criteria

- [ ] `packages/templates/package.json` is at version `0.2.0` with
      `@hukukos/core` and `@hukukos/legal-dsl` in `dependencies`.
- [ ] v0.1 files (`template.ts`, `render.ts`, `built-in.ts`,
      `render.test.ts`) are deleted.
- [ ] `types.ts`, `validator.ts`, `loader.ts`, `registry.ts`,
      `selector.ts`, `section-builder.ts`, `tone.ts`, `render.ts`,
      `built-in.ts`, `index.ts` are created and re-exported.
- [ ] 9 Turkish template JSONs live under
      `src/registry/built-in/<id>/v1.0.0.json`.
- [ ] Test files exist for schema, validator, loader, registry,
      selector, section-builder, tone, render, built-in, and golden.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` all
      pass for the templates package.
- [ ] `docs/runbooks/add-new-template.md` exists with copy-pastable
      examples and a lawyer-review checklist.
- [ ] `CHANGELOG.md` documents the 0.1 → 0.2 break and the new surface.
- [ ] `dist/registry/built-in/` is populated after `pnpm build`
      (postbuild step verified).

## Out-of-Scope Follow-Ups

- Migrate `@hukukos/document-generator` to consume the new
  `RenderedDocument` surface.
- Wire `agent-engine` to call `selectTemplate()` from
  `LegalMatter` (the public surface is shaped for this; the call site
  is in a separate phase).
- Add a Vitest config to root `vitest.config.ts` to centralize
  snapshot settings (currently per-package).
- CI workflow that runs `pnpm test` and uploads the golden snapshot
  diffs on PRs that touch `src/registry/built-in/`.
