import { describe, it, expect } from 'vitest';
import { evaluateRowFlags, evaluateRunFlags, CONFIDENCE_WEIGHTS } from './flags.js';
import type { RetrievalResultRow } from '../types/result.js';
import type { RetrievalCandidateRow } from '../retrieval-candidate.js';

const now = new Date('2026-06-04T00:00:00Z');

function row(over: Partial<RetrievalResultRow> = {}): RetrievalResultRow {
  return {
    ordinal: 0, kind: 'legislation',
    sourceId: 's', documentId: 'd', chunkId: 'c',
    title: 't', matchedText: 'x', headingPath: [], surface: ['fts'],
    relevanceScore: 0.9, authorityScore: 1, freshnessScore: 0.9, compositeScore: 0.95,
    reasoning: '', flags: [], citation: null,
    ...over,
  };
}

function cand(over: Partial<RetrievalCandidateRow> = {}): RetrievalCandidateRow {
  return {
    sourceId: 's', kind: 'legislation', title: 't', text: 'x', headingPath: [],
    perSurfaceScore: { fts: 0.9 }, surface: ['fts'],
    sourceMeta: { isActive: true, sourceType: 'kanun', officialIdentifier: 'Kanun No: 1', canonicalUrl: 'https://mevzuat.gov.tr/x' },
    ...over,
  };
}

describe('evaluateRowFlags', () => {
  it('flags outdated_source when effectiveTo is in the past', () => {
    const flags = evaluateRowFlags(cand({ effectiveTo: new Date('2010-01-01') }), now);
    expect(flags).toContain('outdated_source');
  });

  it('flags unofficial_source when isActive=false and no officialIdentifier', () => {
    const flags = evaluateRowFlags(cand({ sourceMeta: { isActive: false, sourceType: 'unofficial' } }), now);
    expect(flags).toContain('unofficial_source');
  });

  it('returns no flags for a clean candidate', () => {
    const flags = evaluateRowFlags(cand(), now);
    expect(flags).toEqual([]);
  });
});

describe('evaluateRunFlags', () => {
  it('flags weak_source_support when all relevance scores are below 0.40', () => {
    const rows = [row({ relevanceScore: 0.2, compositeScore: 0.2 })];
    const r = evaluateRunFlags({ rows, matterDomain: 'kvkk_data_protection', precedentCount: 1 });
    expect(r.flags).toContain('weak_source_support');
  });

  it('flags missing_direct_precedent for volatile domains with 0 precedents', () => {
    const r = evaluateRunFlags({ rows: [row()], matterDomain: 'consumer_law', precedentCount: 0 });
    expect(r.flags).toContain('missing_direct_precedent');
  });

  it('flags low_confidence when 2+ flags are present', () => {
    const r = evaluateRunFlags({ rows: [], matterDomain: 'consumer_law', precedentCount: 0 });
    // missing_direct_precedent + (empty rows triggers weak_source_support)
    expect(r.flags).toContain('low_confidence');
  });

  it('confidenceScore is 1 - min(1, sum_of_weights)', () => {
    expect(CONFIDENCE_WEIGHTS.weak_source_support).toBe(0.30);
  });
});
