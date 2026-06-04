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
