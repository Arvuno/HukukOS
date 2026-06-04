import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadFromRoots } from './loader.js';

function writeTemplate(dir: string, id: string, version: string, body: object): void {
  const d = join(dir, id);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, `${version}.json`), JSON.stringify(body, null, 2));
}

const tpl = (id: string, version: string, overrides: object = {}) => ({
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

let work: string;
let builtIn: string;
let override: string;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'tmpl-'));
  builtIn = join(work, 'built-in');
  override = join(work, 'override');
  mkdirSync(builtIn, { recursive: true });
  mkdirSync(override, { recursive: true });
});

afterEach(() => rmSync(work, { recursive: true, force: true }));

describe('loadFromRoots', () => {
  it('loads all built-in templates', () => {
    writeTemplate(builtIn, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0'));
    writeTemplate(builtIn, 'tr-b', '1.0.0', tpl('tr-b', '1.0.0'));
    const out = loadFromRoots({ builtInDir: builtIn, overrideDirs: [] });
    expect(out).toHaveLength(2);
  });

  it('override wins on higher semver', () => {
    writeTemplate(builtIn, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0'));
    writeTemplate(override, 'tr-a', '1.1.0', tpl('tr-a', '1.1.0'));
    const out = loadFromRoots({ builtInDir: builtIn, overrideDirs: [override] });
    expect(out).toHaveLength(1);
    expect(out[0]?.version).toBe('1.1.0');
  });

  it('throws on same-version conflict across roots', () => {
    writeTemplate(builtIn, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0'));
    writeTemplate(override, 'tr-a', '1.0.0', tpl('tr-a', '1.0.0', { title: 'override' }));
    expect(() => loadFromRoots({ builtInDir: builtIn, overrideDirs: [override] })).toThrow(
      /version conflict/i,
    );
  });

  it('throws on schema-invalid JSON', () => {
    mkdirSync(join(builtIn, 'tr-bad'), { recursive: true });
    writeFileSync(join(builtIn, 'tr-bad', '1.0.0.json'), '{"template_id":"BadId"}');
    expect(() => loadFromRoots({ builtInDir: builtIn, overrideDirs: [] })).toThrow();
  });

  it('returns empty when the built-in root is empty', () => {
    const out = loadFromRoots({ builtInDir: builtIn, overrideDirs: [] });
    expect(out).toEqual([]);
  });
});
