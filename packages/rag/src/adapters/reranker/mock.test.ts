import { describe, it, expect } from 'vitest';
import { MockRerankerAdapter } from './mock.js';
import type { RetrievalCandidateRow } from '../../retrieval-candidate.js';

function cand(over: Partial<RetrievalCandidateRow> = {}): RetrievalCandidateRow {
  return {
    sourceId: 's', kind: 'legislation', title: 't', text: 'x', headingPath: [],
    perSurfaceScore: { fts: 0.5 }, surface: ['fts'],
    sourceMeta: { isActive: true, sourceType: 'kanun' },
    ...over,
  };
}

describe('MockRerankerAdapter', () => {
  it('returns the input unchanged (identity)', async () => {
    const a = new MockRerankerAdapter();
    const input = { query: 'q', candidates: [cand(), cand({ sourceId: 's2' })] };
    const r = await a.rerank(input);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.reranked).toHaveLength(2);
      expect(r.value.confidence).toBe(0.5);
    }
  });
});
