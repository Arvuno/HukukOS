import { describe, it, expect } from 'vitest';
import { buildService } from './helpers.js';
import type { RetrievalResultRow } from '../../types/result.js';

function rowWith(id: string, score: number, official: boolean, ordinal: number): RetrievalResultRow {
  return {
    ordinal,
    sourceId: 's',
    documentId: 'd',
    chunkId: id,
    title: `T-${id}`,
    canonicalUrl: 'https://example/' + id,
    officialIdentifier: official ? '1234' : undefined,
    court: undefined,
    chamber: undefined,
    date: '2026-06-04',
    matchedText: 'this is a sufficiently long matched text excerpt',
    relevanceScore: score,
    authorityScore: official ? 0.8 : 0.2,
    freshnessScore: 0.9,
    compositeScore: score,
    reasoning: 'r',
    flags: official ? [] : ['unofficial_source'],
  } as unknown as RetrievalResultRow;
}

describe('build citations', () => {
  it('accepts official rows, rejects unofficial ones by default', async () => {
    const { svc } = buildService();
    const rows = [
      rowWith('a', 0.8, true, 0),
      rowWith('b', 0.5, false, 1),
      rowWith('c', 0.4, true, 2),
    ];
    const r = svc.buildCitations(rows, { minCompositeScore: 0.30 });
    expect(r.citations.length).toBe(2);
    expect(r.rejected.find((x) => x.ordinal === 1)?.reason).toContain('unofficial');
  });

  it('includes unofficial when explicitly opted in', async () => {
    const { svc } = buildService();
    const rows = [rowWith('a', 0.5, false, 0)];
    const r = svc.buildCitations(rows, { includeUnofficial: true, minCompositeScore: 0.0 });
    expect(r.citations.length).toBe(1);
  });
});
