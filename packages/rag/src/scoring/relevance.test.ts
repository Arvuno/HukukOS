import { describe, it, expect } from 'vitest';
import { scoreRelevance } from './relevance.js';
import type { RetrievalCandidateRow } from '../retrieval-candidate.js';

function cand(over: Partial<RetrievalCandidateRow> = {}): RetrievalCandidateRow {
  return {
    sourceId: 's', documentId: 'd', chunkId: 'c', kind: 'legislation',
    title: 't', text: 'x', headingPath: [],
    perSurfaceScore: { fts: 0.5 },
    surface: ['fts'],
    sourceMeta: { isActive: true, sourceType: 'kanun' },
    ...over,
  };
}

describe('scoreRelevance', () => {
  it('returns max of per-surface scores when no boosts apply', () => {
    // Single surface so the multi-surface boost doesn't kick in.
    const s = scoreRelevance(cand({ perSurfaceScore: { fts: 0.4, vector: 0.7 }, surface: ['vector'] }), {
      matterLegalSourceIds: new Set(),
      matterPrecedentIds: new Set(),
      rerankerConfidence: 1,
    });
    expect(s).toBeCloseTo(0.7, 5);
  });

  it('adds 0.05 boost when 2+ distinct surfaces surfaced the row', () => {
    const s = scoreRelevance(cand({ perSurfaceScore: { fts: 0.5, vector: 0.5 }, surface: ['fts', 'vector'] }), {
      matterLegalSourceIds: new Set(), matterPrecedentIds: new Set(), rerankerConfidence: 1,
    });
    // 0.5 * 1.05 = 0.525
    expect(s).toBeCloseTo(0.525, 3);
  });

  it('adds 0.03 boost when the matter already cites this source', () => {
    const s = scoreRelevance(cand({ sourceId: 'cited' }), {
      matterLegalSourceIds: new Set(['cited']), matterPrecedentIds: new Set(), rerankerConfidence: 1,
    });
    expect(s).toBeGreaterThan(0.5);
  });

  it('penalises by 0.10 when reranker confidence is below 0.3', () => {
    const s = scoreRelevance(cand({ perSurfaceScore: { fts: 0.5 }, surface: ['fts'] }), {
      matterLegalSourceIds: new Set(), matterPrecedentIds: new Set(), rerankerConfidence: 0.1,
    });
    // 0.5 * (1 - 0.10) = 0.45
    expect(s).toBeCloseTo(0.45, 3);
  });

  it('clamps to [0, 1]', () => {
    const s = scoreRelevance(cand({ perSurfaceScore: { fts: 1.5 } }), {
      matterLegalSourceIds: new Set(), matterPrecedentIds: new Set(), rerankerConfidence: 1,
    });
    expect(s).toBeLessThanOrEqual(1);
  });

  it('returns 0 when no per-surface scores', () => {
    const s = scoreRelevance(cand({ perSurfaceScore: {} }), {
      matterLegalSourceIds: new Set(), matterPrecedentIds: new Set(), rerankerConfidence: 1,
    });
    expect(s).toBe(0);
  });
});
