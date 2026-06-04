import { describe, it, expect } from 'vitest';
import { applyTone, getToneVocabulary } from './tone.js';

describe('getToneVocabulary', () => {
  it('returns citizen phrases for citizen_friendly', () => {
    const v = getToneVocabulary('citizen_friendly');
    expect(v.opening).toContain('Sayın ilgili');
    expect(v.closing).toContain('Saygılarımla');
  });

  it('returns lawyer phrases for lawyer_professional', () => {
    const v = getToneVocabulary('lawyer_professional');
    expect(v.opening).toContain('Sayın');
    expect(v.closing).toContain('Saygılarımızla');
  });
});

describe('applyTone', () => {
  it('does not modify the text when no placeholder is present', () => {
    expect(applyTone('Sabit metin.', 'lawyer_professional')).toBe('Sabit metin.');
  });

  it('substitutes the {{opening}} placeholder with the tone-correct phrase', () => {
    const out = applyTone('{{opening}},', 'citizen_friendly');
    expect(out).toMatch(/^Sayın ilgili/);
  });
});
