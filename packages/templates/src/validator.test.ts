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
