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
