import { describe, it, expect } from 'vitest';
import { expandQuery } from './expand-query.js';
import { createMatterContext, createEmptyLegalMatter } from '@hukukos/legal-dsl';
import type { LegalMatter } from '@hukukos/legal-dsl';
import { UserStorySchema } from '@hukukos/legal-dsl';

const baseStory = UserStorySchema.parse({
  rawInput: 'test',
  workingTitle: 'Test matter',
  submittedAt: '2026-06-04T00:00:00.000Z',
});

function makeMatter(overrides: { primaryDomain?: LegalMatter['primaryDomain']; legalSources?: LegalMatter['legalSources']; precedents?: LegalMatter['precedents']; } = {}): LegalMatter {
  const ctx = createMatterContext();
  const m = createEmptyLegalMatter(ctx, {
    story: baseStory,
    primaryDomain: overrides.primaryDomain ?? 'general_petition',
  });
  return {
    ...m,
    legalSources: overrides.legalSources ?? m.legalSources,
    precedents: overrides.precedents ?? m.precedents,
  };
}

describe('expandQuery', () => {
  it('returns the original query as the first term', () => {
    const r = expandQuery({ query: 'KVKK izni olmadan arıyorlar' });
    expect(r.terms[0]).toBe('KVKK izni olmadan arıyorlar');
    expect(r.usedMatterContext).toBe(false);
  });

  it('expands abbreviations via the term map', () => {
    const r = expandQuery({ query: 'IYS izni' });
    expect(r.terms).toContain('IYS');
    expect(r.terms.some((t) => t.includes('İleti Yönetim Sistemi'))).toBe(true);
  });

  it('adds domain keywords when a matter is provided', () => {
    const matter = makeMatter({ primaryDomain: 'commercial_electronic_communication' });
    const r = expandQuery({ query: 'spam arama', matter });
    expect(r.domain).toBe('commercial_electronic_communication');
    expect(r.usedMatterContext).toBe(true);
    // At least one IYS-related keyword made it in
    expect(r.terms.some((t) => /iys|izinsiz arama|ticari ileti|spam/i.test(t))).toBe(true);
  });

  it('adds cited source labels when the matter has them', () => {
    const matter = makeMatter({
      legalSources: [
        {
          id: 'src_1',
          ref: { statute: { source: 'mevzuat' as const, number: '6563', kind: 'kanun' }, article: '6' },
          label: 'ETBŞS K. m. 6',
          passageQuote: '',
          usage: 'supporting' as const,
          metadata: {},
        },
      ],
    });
    const r = expandQuery({ query: 'arama', matter });
    expect(r.terms).toContain('ETBŞS K. m. 6');
  });

  it('deduplicates terms', () => {
    const r = expandQuery({ query: 'KVKK KVKK KVKK' });
    const seen = new Set(r.terms);
    expect(seen.size).toBe(r.terms.length);
  });

  it('always contains the original query as terms[0]', () => {
    const matter = makeMatter({ primaryDomain: 'kvkk_data_protection' });
    const r = expandQuery({ query: 'KVKK aydınlatma', matter });
    expect(r.terms[0]).toBe('KVKK aydınlatma');
  });

  it('strips word punctuation when matching abbreviations', () => {
    const r = expandQuery({ query: 'KVKK,' });
    expect(r.terms).toContain('KVKK,');
    // Expansion term (without comma) should also be present
    expect(r.terms.some((t) => t === 'KVKK')).toBe(true);
  });
});
