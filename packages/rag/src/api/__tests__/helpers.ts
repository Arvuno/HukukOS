import { RetrievalService } from '../service.js';
import { InMemoryFullTextSearchAdapter } from '../../adapters/full-text/in-memory.js';
import { MockVectorSearchAdapter } from '../../adapters/vector/mock.js';
import { MockRerankerAdapter } from '../../adapters/reranker/mock.js';
import { systemClock } from '../../clock.js';
import { HashEmbeddingProvider } from '../../embedding.js';
import { COMPOSITE_WEIGHTS } from '../../scoring/composite.js';
import { SourceRegistry } from '@hukukos/legal-sources';
import type { FullTextHit } from '../../adapters/full-text/types.js';

const noopLogger = {
  info() {},
  warn() {},
  error() {},
  debug() {},
} as never;

export interface BuildServiceOptions {
  ftsHits?: FullTextHit[];
  vectorDim?: number;
}

export function buildService(options: BuildServiceOptions = {}): { svc: RetrievalService; fts: InMemoryFullTextSearchAdapter } {
  const fts = new InMemoryFullTextSearchAdapter();
  if (options.ftsHits) fts.seed(options.ftsHits);
  const svc = new RetrievalService({
    fts,
    vector: new MockVectorSearchAdapter(options.vectorDim ?? 256),
    reranker: new MockRerankerAdapter(),
    sources: {} as never,
    precedents: {} as never,
    legalSourceRegistry: new SourceRegistry(),
    embedding: new HashEmbeddingProvider(options.vectorDim ?? 256),
    clock: systemClock,
    logger: noopLogger,
    config: { weights: COMPOSITE_WEIGHTS, includeLiveSourceAdapter: false },
  });
  return { svc, fts };
}
