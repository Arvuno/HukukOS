import { describe, it, expect } from 'vitest';
import type { RetrievalResultRow } from './result.js';
import type { Citation } from './citation.js';

describe('RetrievalResultRow', () => {
  it('carries every field the spec requires', () => {
    const citation: Citation = {
      id: 'cite_1', sourceId: 'tr-mevzuat', label: 'TBK m. 11',
      quote: '...', authorityScore: 1, freshnessScore: 0.95, fullReference: 'TBK m. 11',
    };
    const r: RetrievalResultRow = {
      ordinal: 0,
      kind: 'legislation',
      sourceId: 'tr-mevzuat',
      documentId: 'doc-1',
      chunkId: 'chunk-1',
      title: 'TBK m. 11',
      canonicalUrl: 'https://mevzuat.gov.tr/...',
      officialIdentifier: '6098',
      date: '2011-02-04',
      matchedText: 'Sözleşmenin iptaline ilişkin...',
      headingPath: ['Bölüm 2', 'Madde 11'],
      surface: ['fts', 'vector'],
      relevanceScore: 0.9,
      authorityScore: 1,
      freshnessScore: 0.95,
      compositeScore: 0.95,
      reasoning: 'Matched on fts+vector; high relevance; statute authority.',
      flags: [],
      citation,
    };
    expect(r.ordinal).toBe(0);
    expect(r.citation).not.toBeNull();
  });

  it('accepts an explanation row with null citation', () => {
    const r: RetrievalResultRow = {
      ordinal: 5,
      kind: 'explanation',
      sourceId: 'rag',
      title: 'Summary',
      matchedText: 'Bu alanda içtihat bulunamadı.',
      headingPath: [],
      surface: [],
      relevanceScore: 0,
      authorityScore: 0,
      freshnessScore: 0,
      compositeScore: 0,
      reasoning: 'No precedent hits.',
      flags: ['missing_direct_precedent'],
      citation: null,
    };
    expect(r.citation).toBeNull();
  });
});
