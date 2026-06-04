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
    expect(out.safety_banner.join('\n')).toContain('Bu taslak avukat incelemesi gerektirir.');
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
