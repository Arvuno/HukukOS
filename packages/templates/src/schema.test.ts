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
