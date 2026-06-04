import { describe, it, expect } from 'vitest';
import type { Citation } from './citation.js';

describe('Citation', () => {
  it('carries the required fields from the spec', () => {
    const c: Citation = {
      id: 'cite_001',
      sourceId: 'tr-mevzuat-tuketici-kanunu',
      documentId: 'doc-1',
      chunkId: 'chunk-1',
      label: 'TBK m. 11',
      quote: 'Sözleşmenin iptaline ilişkin hükümler...',
      canonicalUrl: 'https://www.mevzuat.gov.tr/...',
      officialIdentifier: 'RG 04.02.2011 / 27836',
      authorityScore: 1.0,
      freshnessScore: 0.95,
      fullReference: 'TBMM · Kanun No. 6098 · m. 11 · RG 04.02.2011',
    };
    expect(c.label).toMatch(/TBK/);
    expect(c.authorityScore).toBeGreaterThan(0.5);
  });

  it('accepts a precedent citation with court and chamber', () => {
    const c: Citation = {
      id: 'cite_002',
      sourceId: 'yargitay',
      precedentId: 'p-1',
      label: 'Yarg. 13. HD 2020/1234 E. 2021/5678 K.',
      quote: 'Dava konusu olayda...',
      court: 'yargitay',
      chamber: '13. HD',
      date: '2021-06-15',
      authorityScore: 0.85,
      freshnessScore: 0.7,
      fullReference: 'Yargıtay 13. HD · 2020/1234 E. · 2021/5678 K. · 15.06.2021',
    };
    expect(c.court).toBe('yargitay');
    expect(c.chamber).toBe('13. HD');
  });
});
