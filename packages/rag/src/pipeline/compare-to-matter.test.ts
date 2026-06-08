import { describe, it, expect } from 'vitest';
import { compareToMatter, type MatterFacts, type ComparablePrecedent } from './compare-to-matter';

const matter: MatterFacts = {
  id: 'm1',
  facts: [
    'İşçi 5 yıl çalıştı.',
    'İhbar ödemesi yapılmadı.',
    'Kıdem tazminatı hesaplanmadı.',
  ],
};

const precA: ComparablePrecedent = {
  id: 'pA',
  summary: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmemesi hukuka aykırıdır.',
  compositeScore: 0.7,
  flags: [],
};
const precB: ComparablePrecedent = {
  id: 'pB',
  summary: 'Vekalet sözleşmesinde süre uzatımı talebi reddedilmiştir.',
  compositeScore: 0.4,
  flags: ['outdated_source'],
};

describe('compareToMatter', () => {
  it('finds matched facts above the threshold', () => {
    const out = compareToMatter([precA, precB], matter);
    const a = out.find((o) => o.precedentId === 'pA')!;
    expect(a.matchedFacts.length).toBeGreaterThan(0);
  });

  it('finds no matches for an unrelated precedent', () => {
    const out = compareToMatter([precB], matter);
    expect(out[0]!.matchedFacts).toEqual([]);
  });

  it('boosts relevanceScore by overlap, capped at 0.2', () => {
    const out = compareToMatter([precA], matter);
    expect(out[0]!.relevanceScore).toBeGreaterThanOrEqual(0.7);
    expect(out[0]!.relevanceScore).toBeLessThanOrEqual(0.9);
  });

  it('passes through confidence flags unchanged', () => {
    const out = compareToMatter([precB], matter);
    expect(out[0]!.cautionFlags).toEqual(['outdated_source']);
  });

  it('returns an empty array for empty precedents', () => {
    expect(compareToMatter([], matter)).toEqual([]);
  });
});
