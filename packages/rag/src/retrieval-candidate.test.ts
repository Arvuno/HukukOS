import { describe, it, expect } from 'vitest';
import type { RetrievalCandidateRow, RetrievalSurface } from './retrieval-candidate.js';

describe('RetrievalCandidateRow', () => {
  it('records which surfaces surfaced a candidate', () => {
    const c: RetrievalCandidateRow = {
      sourceId: 'tr-mevzuat',
      documentId: 'doc-1',
      chunkId: 'chunk-1',
      kind: 'legislation',
      title: 'TBK m. 11',
      text: 'Sözleşmenin iptali...',
      headingPath: ['Bölüm 2', 'Madde 11'],
      articleNumber: '11',
      perSurfaceScore: { fts: 0.82, vector: 0.71 },
      surface: ['fts', 'vector'],
      sourceMeta: {
        isActive: true,
        sourceType: 'kanun',
        authority: 'TBMM',
        canonicalUrl: 'https://mevzuat.gov.tr/...',
        officialIdentifier: '6098',
      },
    };
    expect(c.surface).toContain('fts');
    const s: RetrievalSurface = 'vector';
    expect(s).toBe('vector');
  });

  it('supports a precedent-shaped candidate', () => {
    const c: RetrievalCandidateRow = {
      sourceId: 'yargitay',
      precedentId: 'p-1',
      kind: 'precedent',
      title: 'Yarg. 13. HD kararı',
      text: 'Dava konusu olayda...',
      headingPath: [],
      court: 'yargitay',
      chamber: '13. HD',
      perSurfaceScore: { 'source-adapter': 0.6 },
      surface: ['source-adapter'],
      sourceMeta: { isActive: true, sourceType: 'court_decision' },
    };
    expect(c.kind).toBe('precedent');
    expect(c.court).toBe('yargitay');
  });
});
