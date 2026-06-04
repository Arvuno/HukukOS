import { describe, it, expect } from 'vitest';
import { buildCitation, buildCitations } from './cite.js';
import type { RetrievalResultRow } from '../types/result.js';

function row(over: Partial<RetrievalResultRow> = {}): RetrievalResultRow {
  return {
    ordinal: 0, kind: 'legislation',
    sourceId: 'tr-mevzuat', documentId: 'd', chunkId: 'c',
    title: 'TBK m. 11',
    canonicalUrl: 'https://mevzuat.gov.tr/x',
    officialIdentifier: '6098',
    date: '2011-02-04',
    matchedText: 'Sözleşmenin iptali...',
    headingPath: ['Madde 11'],
    surface: ['fts'],
    relevanceScore: 0.9, authorityScore: 1, freshnessScore: 0.95, compositeScore: 0.95,
    reasoning: '...', flags: [],
    citation: null,
    ...over,
  };
}

describe('buildCitation', () => {
  it('builds a Citation from a row with a quote', () => {
    const c = buildCitation(row());
    expect(c).not.toBeNull();
    expect(c?.label).toBe('TBK m. 11');
    expect(c?.quote).toBe('Sözleşmenin iptali...');
    expect(c?.fullReference).toContain('6098');
  });

  it('returns null for explanation rows', () => {
    const c = buildCitation(row({ kind: 'explanation', citation: null }));
    expect(c).toBeNull();
  });
});

describe('buildCitations', () => {
  it('returns citations and a list of rejections', () => {
    const rows = [
      row({ ordinal: 0 }),                                          // accepted
      row({ ordinal: 1, compositeScore: 0.10 }),                   // rejected: low score
      row({ ordinal: 2, flags: ['unofficial_source'] }),           // rejected: unofficial
      row({ ordinal: 3, kind: 'explanation', citation: null }),    // rejected: explanation
    ];
    const out = buildCitations(rows, { includeUnofficial: false });
    expect(out.citations).toHaveLength(1);
    expect(out.rejected.map((r) => r.ordinal)).toEqual([1, 2, 3]);
  });

  it('keeps unofficial rows when includeUnofficial is true', () => {
    const rows = [row({ ordinal: 0, flags: ['unofficial_source'] })];
    const out = buildCitations(rows, { includeUnofficial: true });
    expect(out.citations).toHaveLength(1);
  });

  it('rejects rows whose quote is too short', () => {
    const out = buildCitations([row({ matchedText: 'kisa' })]);
    expect(out.citations).toHaveLength(0);
    expect(out.rejected[0]?.reason).toContain('quote');
  });
});
