import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LegalMatterSchema,
  CURRENT_DSL_SCHEMA_VERSION,
  deserializeMatter,
  serializeMatter,
  safeDeserializeMatter,
} from './index.js';

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, '..', 'examples');

const exampleFiles = readdirSync(examplesDir).filter((f) => f.endsWith('.json') && f !== 'demo-scenarios.json');

describe('LegalMatter — example fixtures', () => {
  it('discovers at least 5 example matters', () => {
    expect(exampleFiles.length).toBeGreaterThanOrEqual(5);
  });

  for (const file of exampleFiles) {
    it(`validates ${file} against LegalMatterSchema`, () => {
      const raw = readFileSync(join(examplesDir, file), 'utf-8');
      const matter = deserializeMatter(raw);
      expect(matter.schemaVersion).toBe(CURRENT_DSL_SCHEMA_VERSION);
      expect(matter.id.startsWith('mtr_')).toBe(true);
      expect(matter.intake.rawInput.length).toBeGreaterThan(0);
      expect(matter.outputs.every((o) => o.isDraft === true)).toBe(true);
    });

    it(`${file} survives a serialize → deserialize round-trip`, () => {
      const raw = readFileSync(join(examplesDir, file), 'utf-8');
      const matter = deserializeMatter(raw);
      const serialized = serializeMatter(matter);
      const reparsed = deserializeMatter(serialized);
      expect(reparsed).toEqual(matter);
    });
  }

  it('rejects an example with a wrong id prefix', () => {
    const raw = readFileSync(join(examplesDir, exampleFiles[0] ?? ''), 'utf-8');
    const matter = JSON.parse(raw) as Record<string, unknown>;
    matter.id = 'WRONG_id123';
    const result = LegalMatterSchema.safeParse(matter);
    expect(result.success).toBe(false);
  });

  it('safeDeserializeMatter returns ok=false for invalid JSON', () => {
    const r = safeDeserializeMatter('{ not json');
    expect(r.ok).toBe(false);
  });

  it('safeDeserializeMatter returns ok=false for invalid schema', () => {
    const r = safeDeserializeMatter({ id: 'mtr_x', schemaVersion: '99.0' });
    expect(r.ok).toBe(false);
  });
});
