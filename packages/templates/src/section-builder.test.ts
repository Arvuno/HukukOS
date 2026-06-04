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
