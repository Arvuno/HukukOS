import { describe, it, expect } from 'vitest';
import { scoreCandidate } from './score.js';
import type { RetrievalCandidateRow } from '../retrieval-candidate.js';

const now = new Date('2026-06-04T00:00:00Z');
const clock = { now: () => now };

function cand(over: Partial<RetrievalCandidateRow> = {}): RetrievalCandidateRow {
  return {
    sourceId: 's', kind: 'legislation', title: 't', text: 'x', headingPath: [],
    perSurfaceScore: { fts: 0.8 }, surface: ['fts'],
    sourceMeta: { isActive: true, sourceType: 'kanun', officialIdentifier: 'Kanun No: 1', canonicalUrl: 'https://mevzuat.gov.tr/x' },
    ...over,
  };
}

describe('scoreCandidate', () => {
  it('produces a ResultRow with all 4 scores', () => {
    const r = scoreCandidate(cand(), {
      matterLegalSourceIds: new Set(),
      matterPrecedentIds: new Set(),
      rerankerConfidence: 1,
      clock,
      ordinal: 0,
    });
    expect(r.relevanceScore).toBeCloseTo(0.8, 1);
    expect(r.authorityScore).toBe(1);
    expect(r.freshnessScore).toBeGreaterThanOrEqual(0.5);
    expect(r.compositeScore).toBeGreaterThan(0.5);
  });

  it('respects the ordinal passed via context', () => {
    const r = scoreCandidate(cand(), {
      matterLegalSourceIds: new Set(), matterPrecedentIds: new Set(),
      rerankerConfidence: 1, clock, ordinal: 7,
    });
    expect(r.ordinal).toBe(7);
  });
});
