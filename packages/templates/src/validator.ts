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
        `duplicate section key "${s.key}" (DSL petition section type) in template ${template.template_id}`,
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
