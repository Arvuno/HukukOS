import { describe, it, expect } from 'vitest';
import { builtInTemplates } from './built-in.js';
import { validateTemplate } from './validator.js';

describe('builtInTemplates', () => {
  it('ships exactly 9 templates at v1.0.0', () => {
    expect(builtInTemplates).toHaveLength(9);
    for (const t of builtInTemplates) {
      expect(t.version).toBe('1.0.0');
    }
  });

  it('every template passes the semantic validator', () => {
    const knownIds = new Set(builtInTemplates.map((t) => t.template_id));
    for (const t of builtInTemplates) {
      expect(() => validateTemplate(t, knownIds)).not.toThrow();
    }
  });

  it('all 9 expected ids are present', () => {
    const ids = new Set(builtInTemplates.map((t) => t.template_id));
    for (const id of [
      'tr-cimer-complaint',
      'tr-kvkk-application',
      'tr-trade-ministry-complaint',
      'tr-consumer-arbitration-application',
      'tr-bank-internal-complaint',
      'tr-cease-and-desist-notice',
      'tr-prosecutor-complaint-draft',
      'tr-administrative-objection',
      'tr-generic-petition',
    ]) {
      expect(ids.has(id)).toBe(true);
    }
  });
});
