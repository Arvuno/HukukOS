# Petition Template System — Design Spec

**Status:** Draft for review
**Date:** 2026-06-04
**Package:** `packages/templates`
**Target version:** `@hukukos/templates` `0.2.0` (breaking — replaces v0.1)

---

## 1. Context

HukukOS today ships a v0.1 template system in `packages/templates` with two
simple Turkish templates (`tr-dilekce-genel`, `tr-ihtarname-genel`) and a flat
`Block`-based renderer. The system has no versioning, no jurisdiction
awareness, no workflow mapping, no tone control, and no semantic validator.
It is sufficient for a smoke test but cannot carry a real petition through
`agent-engine → rag → document-generator` while preserving the trace, safety
and version guarantees the rest of HukukOS already enforces.

This spec defines the v1 petition template system: a richer, versioned,
jurisdiction-aware, agent-decoupled template package that
`@hukukos/agent-engine`, `@hukukos/rag`, and `@hukukos/document-generator`
can all consume.

## 2. Goals & Non-Goals

### Goals (v1)

1. **Replace v0.1** — `Template`/`Block`/`renderTemplate` and the two
   built-ins are deleted. The new types are the only template shape.
2. **Reusable, versioned, jurisdiction-aware.** Every template carries
   `template_id`, semver `version`, `jurisdiction`, `domain`, `workflow_type`,
   `target_authority`.
3. **Section-based.** A petition is an ordered list of typed `SectionSpec`s
   that map to `PetitionSectionType` from `@hukukos/legal-dsl`.
4. **Lawyer-reviewable.** Templates are JSON files on disk; lawyers can
   read, edit, and PR them without touching TypeScript.
5. **Override-by-version.** A lawyer override with the same `template_id`
   and a higher semver wins over the built-in.
6. **Two tones.** Each template is either `citizen_friendly` or
   `lawyer_professional` (default); the renderer picks phrasing per tone.
7. **Source-grounded.** A `citation_required: true` section mandates an
   `allowed_sources` list; the validator refuses malformed templates.
8. **Selection driven by Legal DSL.** A selector accepts
   `{ jurisdiction, domain, workflowType, authority? }` and returns the
   best matching template as `Result<Template, SelectionError>`.
9. **Deterministic renderer.** `renderTemplate` runs without an LLM and
   produces a structured `RenderedDocument` that downstream tools (incl.
   `document-generator`) can serialize.
10. **Initial Turkish set.** Nine templates ship: CIMER, KVKK, Trade
    Ministry, Consumer Arbitration, Bank internal, Cease & Desist,
    Prosecutor draft, Administrative objection, Generic petition.

### Non-Goals (v1)

- Visual template editor (lawyers edit JSON in any text editor).
- Database-backed custom templates (configurable override dirs only).
- Runtime hot-reload (loader runs at process start).
- Non-TR jurisdictions (extensible types, only TR ships).
- LLM-based generation within the template package itself — that lives in
  `agent-engine` and consumes the structured `RenderedDocument`.
- Replacing `@hukukos/document-generator`. This spec shapes the new
  template surface so the docx generator's migration is mechanical but
  does not include that migration.

## 3. Architecture

```
packages/templates/
├── src/
│   ├── types.ts               Zod schemas (template + section + field + tone + output format)
│   ├── schema.test.ts         Zod round-trip + invalid-payload cases
│   ├── registry.ts            TemplateRegistry class: load, get, list, latest
│   ├── registry.test.ts       Registry load/get/list behavior
│   ├── loader.ts              Disk loader: built-in root + override root(s)
│   ├── loader.test.ts         Built-in vs override precedence, semver winner, conflict
│   ├── validator.ts           Semantic checks on top of Zod
│   ├── validator.test.ts      Required sections, citation_required, placeholders
│   ├── selector.ts            selectTemplate({...}) → Result<Template, SelectionError>
│   ├── selector.test.ts       Hit / miss / tie-break
│   ├── section-builder.ts     buildSections(template, ctx) → SectionPlan[]
│   ├── section-builder.test.ts  Missing-fact detection, happy path
│   ├── tone.ts                Tone vocabulary & application at render time
│   ├── tone.test.ts           Citizen vs lawyer output for the same template
│   ├── render.ts              renderTemplate(template, ctx) → RenderedDocument (deterministic)
│   ├── render.test.ts         End-to-end render of an initial template
│   ├── index.ts               Public surface
│   ├── built-in.ts            Re-exports the registry/built-in/*.json manifests
│   └── registry/
│       ├── built-in/
│       │   ├── tr-cimer-complaint/v1.0.0.json
│       │   ├── tr-kvkk-application/v1.0.0.json
│       │   ├── tr-trade-ministry-complaint/v1.0.0.json
│       │   ├── tr-consumer-arbitration-application/v1.0.0.json
│       │   ├── tr-bank-internal-complaint/v1.0.0.json
│       │   ├── tr-cease-and-desist-notice/v1.0.0.json
│       │   ├── tr-prosecutor-complaint-draft/v1.0.0.json
│       │   ├── tr-administrative-objection/v1.0.0.json
│       │   └── tr-generic-petition/v1.0.0.json
│       └── override/          Empty placeholder dir (.gitkeep), runbook-driven
├── tests/
│   └── golden.test.ts         Snapshot of one full build for each of the 9 templates
├── docs/runbooks/
│   └── add-new-template.md
└── package.json               (existing — deps + scripts already in place)
```

### Layering

- **types** (no imports from this package) — pure Zod schemas.
- **loader** (imports types) — disk I/O only; no registry state.
- **validator** (imports types) — pure checks; throws `ValidationError` from
  `@hukukos/core`.
- **registry** (imports loader + validator) — in-memory map keyed by
  `template_id` → sorted semver versions.
- **selector** (imports registry) — read-only lookup.
- **section-builder** (imports types + legal-dsl) — produces a per-template
  plan; surfaces `MissingFact[]` rather than inventing values.
- **render** (imports section-builder + tone) — deterministic text
  assembly, no LLM, no I/O.
- **tone** (imports types) — vocabulary maps; pure functions.

## 4. Public API

```ts
// types.ts (excerpt)
import {
  JurisdictionCodeSchema, // re-exported from @hukukos/legal-dsl
  LegalDomainSchema,
  LegalWorkflowTypeSchema,
  AuthorityTypeSchema,
  PetitionSectionTypeSchema,
} from '@hukukos/legal-dsl';

export const ToneSchema = z.enum(['citizen_friendly', 'lawyer_professional']);
export type Tone = z.infer<typeof ToneSchema>;

export const FieldSpecSchema = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]*$/),
  type: z.enum(['string', 'date', 'money', 'enum', 'person', 'address']),
  hint: z.string().min(1).max(500),
  example: z.string().optional(),
  required_when: z
    .object({ field: z.string(), equals: z.string() })
    .optional(),
});

export const ValidationRuleSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('min_length'), value: z.number().int().positive() }),
  z.object({ kind: z.literal('max_length'), value: z.number().int().positive() }),
  z.object({ kind: z.literal('regex'), value: z.string(), message: z.string() }),
  z.object({ kind: z.literal('enum'), values: z.array(z.string()).min(1) }),
  z.object({ kind: z.literal('required_when'), field: z.string(), equals: z.string() }),
]);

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

export const OutputFormatSchema = z.object({
  paper: z.enum(['A4', 'Letter']).default('A4'),
  margins_mm: z.object({
    top: z.number().int().nonnegative().default(25),
    right: z.number().int().nonnegative().default(25),
    bottom: z.number().int().nonnegative().default(25),
    left: z.number().int().nonnegative().default(25),
  }),
  font_family: z.string().default('Times New Roman'),
  font_size_pt: z.number().int().positive().default(12),
});

export const TemplateSchema = z.object({
  template_id: z.string().regex(/^[a-z]{2}-[a-z0-9-]+$/), // e.g. "tr-cimer-complaint"
  version: z.string().regex(/^\d+\.\d+\.\d+$/), // semver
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
  superseded_by: z.string().regex(/^[a-z]{2}-[a-z0-9-]+$/).optional(),
  reviewed_by: z.string().optional(),
  reviewed_at: z.string().datetime().optional(),
});
export type Template = z.infer<typeof TemplateSchema>;
```

```ts
// loader.ts
export interface LoadOptions {
  builtInDir: string;                 // mandatory
  overrideDirs?: string[];            // env-driven
  // env: HUKUKOS_TEMPLATES_OVERRIDE_DIR, colon-separated
}
export function loadFromRoots(opts: LoadOptions): Template[];

// registry.ts
export interface ListOptions {
  includeDeprecated?: boolean; // default false; deprecated = has superseded_by
}
export class TemplateRegistry {
  static fromLoaded(templates: Template[]): TemplateRegistry;
  get(id: string, version?: string): Template | undefined;
  latest(id: string): Template | undefined;
  list(options?: ListOptions): Template[];
  listIds(): string[];
}
```

```ts
// selector.ts
export interface SelectionCriteria {
  jurisdiction: JurisdictionCode;
  domain: LegalDomain;
  workflowType: LegalWorkflowType;
  authority?: AuthorityType;     // optional tie-breaker
}
export type SelectionError =
  | { kind: 'no_match'; criteria: SelectionCriteria }
  | { kind: 'multiple_matches'; candidates: string[] };

export function selectTemplate(
  registry: TemplateRegistry,
  criteria: SelectionCriteria
): Result<Template, SelectionError>;
```

```ts
// section-builder.ts
export interface SectionContext {
  fields: Record<string, unknown>;          // user-provided field values
  facts: Array<{ id: string; kind: string; summary: string }>;
  citations: Array<{ id: string; kind: string; passage: string }>;
}

export interface SectionPlan {
  key: string;                              // matches SectionSpec.key
  title: string;                            // localized title
  ordinal: number;
  body_paragraphs: string[];                // deterministic placeholders filled
  citation_slots: Array<{ id: string; resolved: boolean; source_id?: string }>;
  missing_facts: string[];                  // FactKind values not found in context
  generator_instruction: string;            // to be consumed by agent-engine
}

export function buildSections(
  template: Template,
  ctx: SectionContext
): { sections: SectionPlan[]; warnings: string[] };
```

```ts
// render.ts
export interface RenderContext {
  fields: Record<string, unknown>;
  facts: SectionContext['facts'];
  citations: SectionContext['citations'];
}

export interface RenderedBlock {
  type: 'heading' | 'paragraph' | 'list' | 'citation-slot' | 'placeholder';
  text?: string;
  items?: string[];
  citation?: {
    label: string;
    status: 'pending' | 'resolved' | 'unresolved';
    source_ids: string[];
  };
}

export interface RenderedDocument {
  template_id: string;
  version: string;
  is_draft: true;
  safety_banner: string[];
  output_format: Template['output_format_rules'];
  blocks: RenderedBlock[];
  metadata: { tone: Tone; jurisdiction: JurisdictionCode };
}

export function renderTemplate(
  template: Template,
  ctx: RenderContext
): RenderedDocument;
```

## 5. Data Flow

```
LegalMatter
  │
  │ matter.workflow.type, matter.primaryDomain, matter.routing[0].authority
  ▼
selectTemplate(registry, { jurisdiction, domain, workflowType, authority })
  │  → Result<Template, SelectionError>
  │
  ▼
template = ...                                      // immutable
  │
  ▼
buildSections(template, ctx)
  │  → { sections: SectionPlan[]; warnings: string[] }
  │     (warnings include MissingFact kinds the agent must go retrieve)
  │
  ▼
renderTemplate(template, ctx)
  │  → RenderedDocument  (deterministic, no LLM)
  │
  ▼
document-generator (next phase) → DOCX/PDF
```

## 6. Versioning

- Semver `MAJOR.MINOR.PATCH`.
- `MAJOR` — legal-relevance change: new required field, section reorder,
  tone switch, removed `allowed_sources`. Lawyers MUST re-review.
- `MINOR` — additive optional field, new optional section, new vocabulary
  entry in `tone_notes`.
- `PATCH` — typo, wording fix, validation rule clarification, doc string.
- Registry keeps **all** versions loaded; `get(id)` returns the highest
  semver that is not `superseded_by`-pointed; `get(id, '1.2.0')` returns
  that exact version.
- `superseded_by` is a forward pointer; the registry marks the old
  version as deprecated in `list()` output (via a new
  `TemplateRegistry.list({ includeDeprecated: false })` overload).

## 7. Override Model

- Built-in root: `packages/templates/src/registry/built-in/`.
- Override root(s):
  1. `./packages/templates/src/registry/override/` (empty placeholder, runbook explains).
  2. Any directory listed in `HUKUKOS_TEMPLATES_OVERRIDE_DIR` (colon-separated).
- Loader walks all roots; for each `(template_id)` it keeps the highest
  semver; conflicts at the same version are a hard error
  (`ValidationError: TEMPLATE_VERSION_CONFLICT`).
- Lawyer overrides are **full templates** — partial overrides (a JSON
  fragment that "extends" a built-in) are explicitly out of scope for v1.
  This keeps lawyer diffs self-contained and reviewable; the JSON is the
  whole truth. The runbook explains the rationale and shows the
  `tr-generic-petition/v1.0.0.json` shape as the canonical starting
  point for any override.

## 8. Selection Algorithm

```
selectTemplate(registry, c):
  candidates = registry.list().filter(t =>
    t.jurisdiction === c.jurisdiction
    && t.domain === c.domain
    && t.workflow_type === c.workflowType
    && (c.authority === undefined || t.target_authority === c.authority || t.target_authority === 'ANY')
  )
  if candidates.length === 0 → err(no_match)
  if candidates.length === 1 → ok(candidates[0])
  if multiple candidates differ only by target_authority
    → prefer exact authority match over 'ANY'
  else
    → err(multiple_matches) and surface candidate ids
```

The agent engine interprets `multiple_matches` as a hard stop (refuse to
auto-pick) and asks the user.

## 9. Validation Rules (semantic, on top of Zod)

The validator (`validator.ts`) enforces:

1. **Unique section keys** within a template.
2. **Citation-rule coherence:** if `citation_required: true` then
   `allowed_sources` is non-empty.
3. **Section ordering:** keys form a sequence that does not duplicate a
   required DSL `PetitionSectionType` (e.g. can't claim two `header`
   sections).
4. **Field rules:** if a `required_when` references field X then X exists
   in either `required_fields` or `optional_fields`.
5. **Word limits:** if both `min_words` and `max_words` are set,
   `min_words <= max_words`.
6. **Field name format:** snake_case (enforced by Zod regex).
7. **Supersede chain:** if `superseded_by` is set, it points to a
   `template_id` that is also currently loaded. A `'<id>@<version>'`
   pin syntax is **not** supported in v1 — supersede points to a
   template id only; the version is implied to be the latest. If the
   validator cannot find any loaded template with the superseded id
   at any version, it raises `TEMPLATE_SUPERSEDE_NOT_FOUND`.
8. **Semver monotonicity within an id:** when multiple versions of the
   same id are loaded, semver comparison is the only sort key (no
   arbitrary order allowed).

The validator runs on every load; the loader fails fast on the first
violation and the registry never holds an invalid template.

## 10. Tone Application

- `tone` is a template-level enum. Default: `lawyer_professional`.
- A small `tone.ts` module exposes a vocabulary map per tone:
  - `citizen_friendly`: "Sayın ilgili," / "Saygılarımla," / "Yazımı
    ekte bilgilerinize sunarım." / shorter paragraphs / second-person
    "siz".
  - `lawyer_professional`: "Sayın .../..., " / "Saygılarımızla," /
    legal-citation style / third-person formal.
- `tone_notes` is a free-form array on the template; the renderer
  includes them as inline directives in the rendered preview but does
  not transform them.
- Section-level tone overrides are **out of scope** for v1 (a template
  is one or the other; mixing is a v2 need).

## 11. Error Handling

- All expected failures are typed via `Result<T, E>` from
  `@hukukos/core`. The selector returns
  `Result<Template, SelectionError>`.
- All invariant violations throw `ValidationError` (from
  `@hukukos/core`) with a stable `code`:
  - `TEMPLATE_SCHEMA_INVALID` (Zod parse failure)
  - `TEMPLATE_VALIDATION_FAILED` (semantic check)
  - `TEMPLATE_VERSION_CONFLICT` (override conflict)
  - `TEMPLATE_SUPERSEDE_NOT_FOUND` (forward pointer missing)
- Unexpected errors (e.g. `ENOENT` on disk read) are raw — the loader
  fails to start, by design, so misconfiguration is loud.
- Every rendered document has `is_draft: true` literal in the type and
  a `safety_banner` array with at least one entry when `safety_notes`
  is non-empty. This is the hard `isDraft` invariant, carried over from
  v0.1.

## 12. Testing Strategy

- **Unit (Vitest):**
  - `schema.test.ts` — Zod round-trip + every invalid-payload case.
  - `registry.test.ts` — load, get, latest, list, list with deprecation.
  - `loader.test.ts` — built-in vs override precedence; same-version
    conflict; missing-root graceful failure.
  - `validator.test.ts` — each of the 8 semantic rules.
  - `selector.test.ts` — hit / miss / authority tie-break /
    multiple_matches.
  - `section-builder.test.ts` — missing facts surfaced; happy path
    emits one plan per section.
  - `tone.test.ts` — same template, both tones, expected phrases.
  - `render.test.ts` — `is_draft: true` invariant; safety banner;
    citation slot statuses.
- **Golden (`tests/golden.test.ts`):** one snapshot per initial template,
  compared against a checked-in JSON fixture under
  `tests/__snapshots__/`. Any snapshot diff is a deliberate template
  change (the runbook documents how to update).
- **No LLM in any test path.** The renderer is deterministic.

## 13. Initial Turkish Template Set (v1.0.0)

| `template_id` | Title | Domain | Workflow | Authority |
|---|---|---|---|---|
| `tr-cimer-complaint` | CIMER Şikâyet Dilekçesi | `administrative_complaint` | `cimer_complaint` | `CIMER` |
| `tr-kvkk-application` | KVKK Başvuru Formu | `kvkk_data_protection` | `kvkk_application` | `KVKK_AUTHORITY` |
| `tr-trade-ministry-complaint` | Ticaret Bakanlığı Şikâyeti | `consumer_law` | `trade_ministry_complaint` | `TRADE_MINISTRY` |
| `tr-consumer-arbitration-application` | Tüketici Hakem Heyeti Başvurusu | `consumer_law` | `consumer_arbitration_application` | `CONSUMER_ARBITRATION_COMMITTEE` |
| `tr-bank-internal-complaint` | Banka İç Şikâyet Yazısı | `banking_complaint` | `bank_complaint` | `BANK_INTERNAL_COMPLAINT` |
| `tr-cease-and-desist-notice` | İhtarname | `general_petition` | `cease_and_desist_notice` | `OPPOSING_PARTY_DIRECT` |
| `tr-prosecutor-complaint-draft` | Savcılık Suç Duyurusu Taslağı | `criminal_complaint` | `prosecutor_complaint` | `PROSECUTOR_OFFICE` |
| `tr-administrative-objection` | İdari İtiraz Dilekçesi | `administrative_complaint` | `administrative_objection` | `ADMINISTRATIVE_COURT` |
| `tr-generic-petition` | Genel Dilekçe | `general_petition` | `unspecified` | `ANY` |

Each ships at v1.0.0 with `tone: lawyer_professional` (except
`tr-generic-petition` which is `citizen_friendly` to demonstrate both).
`tr-cease-and-desist-notice` and `tr-generic-petition` re-author the
former v0.1 built-ins; the other seven are net-new.

## 14. Runbook (outline for `docs/runbooks/add-new-template.md`)

The runbook covers, in order:

1. **Why a new template?** — list the workflow + authority it serves and
   why a built-in doesn't already cover it.
2. **Pick the ids** — `template_id` (kebab-case, jurisdiction prefix),
   semver `version` (start at `1.0.0` for new templates; `1.x.0` for
   variants of an existing id).
3. **Author the JSON** under
   `packages/templates/src/registry/built-in/<template_id>/<version>.json`.
   The runbook links a minimal JSON skeleton and a complete example
   (`tr-generic-petition/v1.0.0.json`).
4. **Validate locally** —
   `pnpm --filter @hukukos/templates test -- --reporter=verbose`.
5. **Add a golden snapshot** — `pnpm --filter @hukukos/templates test
   -u` (Vitest `--update`) to refresh the snapshot, then inspect the
   diff in the PR.
6. **Bump the version** — the runbook lists which change classes
   require MAJOR vs MINOR vs PATCH (mirrors §6).
7. **Override (lawyer customization)** — drop the full template JSON
   into `HUKUKOS_TEMPLATES_OVERRIDE_DIR` with a higher version; the
   loader picks it up automatically. The runbook warns that overrides
   are **full** templates (no partial override).
8. **Review** — the PR template includes a "lawyer review" checklist
   (section completeness, safety notes, citation rules, tone).
9. **Registering in the spec** — if this is a new
   jurisdiction/workflow not in §13, add it to the table in this spec
   in the same PR.

## 15. Dependencies

- **Runtime:** `zod` (already in `dependencies`), `@hukukos/core`
  (Result, errors — re-uses the existing dependency from
  `@hukukos/document-generator`), `@hukukos/legal-dsl` (re-exports the
  enums so templates don't duplicate string unions).
- **Dev:** `@hukukos/config`, `typescript`, `vitest`, `rimraf` — all
  already in `devDependencies`.
- **No new packages.**

## 16. Migration Plan (v0.1 → v1)

1. Delete `src/template.ts`, `src/render.ts`, `src/built-in.ts`,
   `src/render.test.ts` (all four are replaced).
2. Add the new files per §3.
3. Update `src/index.ts` to re-export the new public surface.
4. Re-author `tr-dilekce-genel` and `tr-ihtarname-genel` as
   `tr-generic-petition/v1.0.0.json` and
   `tr-cease-and-desist-notice/v1.0.0.json`.
5. Ship the other 7 initial templates.
6. Bump `package.json` to `0.2.0` and add a `CHANGELOG.md` entry.
7. **Out of scope here:** updating
   `@hukukos/document-generator` to import the new surface. That
   migration is a follow-up phase; the new public surface is shaped
   to make it mechanical.

## 17. Resolved Implementation Decisions

- **Snapshot fixtures location:** `tests/__snapshots__/` (Vitest
  convention). One `.json` per initial template.
- **JSON bundling:** the loader uses
  `import.meta.glob('../registry/built-in/**/*.json', { eager: true, import: 'default' })`
  so the published `.js` ships the templates inline. The JSON files
  themselves are **also** copied into `dist/registry/built-in/` via a
  small `postbuild` step, so lawyers can inspect them in the
  installed package. Override dirs are always loaded from disk at
  runtime via `fs.readdir` — they are not bundled.
- **Override dir resolution:** the env var
  `HUKUKOS_TEMPLATES_OVERRIDE_DIR` is a colon-separated list of
  absolute paths. The default empty list falls back to the
  in-package `src/registry/override/` directory (always present,
  may be empty).

## 18. Validation Status (target, after implementation)

```
typecheck   ✅ tsc --noEmit                              0 errors
test        ✅ vitest run                                all green
lint        ✅ eslint src                                0 errors / 0 warnings
build       ✅ tsc -p tsconfig.json                      dist/ emitted
golden      ✅ 9/9 snapshots match
downstream  ✅ @hukukos/document-generator typecheck     0 errors (existing
                                                          re-exports preserved)
                                                          (NOTE: consumer
                                                          migration is a
                                                          follow-up phase)
```
