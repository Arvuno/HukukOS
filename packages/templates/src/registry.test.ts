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
