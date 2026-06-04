import { describe, it, expect } from 'vitest';
import { buildService } from './helpers.js';

describe('search legislation by keyword', () => {
  it('returns the right row when the keyword matches', async () => {
    const { svc } = buildService({
      ftsHits: [{
        sourceId: 'tr-mevzuat',
        documentId: 'd',
        chunkId: 'c',
        score: 0.5,
        text: 'Sözleşmenin iptaline ilişkin hükümler burada',
        headingPath: ['Madde 11'],
        articleNumber: '11',
        sourceMeta: {
          isActive: true,
          officialIdentifier: '6098',
          canonicalUrl: 'https://mevzuat.gov.tr/...',
        },
      }],
    });
    const r = await svc.searchLegislation('iptal');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.rows.length).toBeGreaterThan(0);
    const top = r.value.rows[0]!;
    expect(top.matchedText).toContain('iptal');
    expect(top.officialIdentifier).toBe('6098');
  });
});
