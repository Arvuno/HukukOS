import { describe, it, expect } from 'vitest';
import { normalizeLegislation, normalizePrecedent } from './normalize.js';
import type { FullTextHit } from '../adapters/full-text/types.js';
import type { VectorSearchHit } from '../adapters/vector/types.js';
import type { PrecedentRow } from '../repositories/precedent.repository.js';

describe('normalizeLegislation', () => {
  it('merges FTS and vector hits that share a chunkId, summing surfaces', () => {
    const fts: FullTextHit = {
      sourceId: 'tr-mevzuat', documentId: 'd', chunkId: 'c', score: 0.8,
      text: 'iptal', headingPath: [], sourceMeta: { isActive: true },
    };
    const vec: VectorSearchHit = {
      sourceId: 'tr-mevzuat', documentId: 'd', chunkId: 'c', score: 0.7,
      text: 'iptal', headingPath: [], sourceMeta: { isActive: true },
    };
    const out = normalizeLegislation([fts], [vec]);
    expect(out).toHaveLength(1);
    expect(out[0]?.surface).toEqual(expect.arrayContaining(['fts', 'vector']));
  });

  it('deduplicates by chunkId', () => {
    const fts: FullTextHit = { sourceId: 's', documentId: 'd', chunkId: 'c', score: 0.5, text: 'x', headingPath: [], sourceMeta: { isActive: true } };
    const out = normalizeLegislation([fts, fts, fts], []);
    expect(out).toHaveLength(1);
  });
});

describe('normalizePrecedent', () => {
  it('converts a PrecedentRow into a candidate', () => {
    const row: PrecedentRow = {
      id: 'p1', court: 'yargitay', decisionNumber: '2020/1', decisionDate: new Date(), title: 'X', metadata: {},
    };
    const c = normalizePrecedent(row);
    expect(c.kind).toBe('precedent');
    expect(c.precedentId).toBe('p1');
  });
});
