import { describe, it, expect } from 'vitest';
import { runPipeline } from './pipeline.js';
import { InMemoryFullTextSearchAdapter } from '../adapters/full-text/in-memory.js';
import { MockVectorSearchAdapter } from '../adapters/vector/mock.js';
import { MockRerankerAdapter } from '../adapters/reranker/mock.js';
import { systemClock } from '../clock.js';
import { HashEmbeddingProvider } from '../embedding.js';
import { COMPOSITE_WEIGHTS } from '../scoring/composite.js';
import { SourceRegistry } from '@hukukos/legal-sources';

const noopLogger = { info() {}, warn() {}, error() {}, debug() {}, trace() {}, fatal() {}, child() { return this; }, level: 'silent' } as never;

describe('runPipeline', () => {
  it('returns an empty result set when no adapter produces a hit', async () => {
    const fts = new InMemoryFullTextSearchAdapter();
    const vec = new MockVectorSearchAdapter(3);
    const out = await runPipeline(
      {
        kind: 'search_legislation',
        query: { original: 'nothing matches this', expanded: ['nothing matches this'] },
        filters: {},
      },
      {
        fts, vector: vec, reranker: new MockRerankerAdapter(),
        legalSourceRegistry: new SourceRegistry(),
        embedding: new HashEmbeddingProvider(3),
        clock: systemClock, logger: noopLogger,
        config: { weights: COMPOSITE_WEIGHTS, includeLiveSourceAdapter: false },
      },
    );
    expect(out.rows).toEqual([]);
    expect(out.run.steps.length).toBeGreaterThan(0);
  });

  it('produces a row when FTS has a hit', async () => {
    const fts = new InMemoryFullTextSearchAdapter();
    fts.seed([{
      sourceId: 'tr-mevzuat', documentId: 'd1', chunkId: 'c1', score: 0.5,
      text: 'Sözleşmenin iptaline ilişkin hükümler',
      headingPath: ['Madde 11'],
      sourceMeta: { isActive: true, officialIdentifier: '6098', canonicalUrl: 'https://mevzuat.gov.tr/x' },
    }]);
    const vec = new MockVectorSearchAdapter(3);
    const out = await runPipeline(
      {
        kind: 'search_legislation',
        query: { original: 'iptal', expanded: ['iptal'] },
        filters: { limit: 5 },
      },
      {
        fts, vector: vec, reranker: new MockRerankerAdapter(),
        legalSourceRegistry: new SourceRegistry(),
        embedding: new HashEmbeddingProvider(3),
        clock: systemClock, logger: noopLogger,
        config: { weights: COMPOSITE_WEIGHTS, includeLiveSourceAdapter: false },
      },
    );
    expect(out.rows).toHaveLength(1);
    expect(out.run.kind).toBe('search_legislation');
    expect(out.run.steps.length).toBeGreaterThan(0);
  });
});
