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
