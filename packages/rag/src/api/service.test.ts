import { describe, it, expect } from 'vitest';
import { RetrievalService } from './service.js';
import type { RetrievalRun } from '../audit/run.js';

const noopDeps = {
  fts: {} as never,
  vector: {} as never,
  reranker: {} as never,
  sources: {} as never,
  precedents: {} as never,
  legalSourceRegistry: {} as never,
  embedding: {} as never,
  clock: { now: () => new Date('2026-06-04T00:00:00.000Z') },
  logger: { info() {}, warn() {}, error() {}, debug() {} },
  config: {},
} as never;

function buildRun(): RetrievalRun {
  return {
    id: 'run-1',
    kind: 'search_legislation',
    startedAt: new Date('2026-06-04T00:00:00.000Z'),
    finishedAt: new Date('2026-06-04T00:00:00.001Z'),
    query: { original: 'q', expanded: ['q'] },
    filters: {},
    steps: [{ stage: 'fts_search', explanation: 'FTS returned 1 hit', ts: new Date(), inCount: 1, outCount: 1, droppedCount: 0 }],
    confidence: {
      flags: ['weak_source_support', 'outdated_source'],
      evidence: { weak_source_support: '1 hit, 1 source', outdated_source: 'effective 1990' },
      confidenceScore: 0.55,
    },
    resultIds: [0, 1],
  } as unknown as RetrievalRun;
}

describe('RetrievalService.explainRetrieval', () => {
  it('defaults to Turkish and uses Turkish labels', () => {
    const svc = new RetrievalService(noopDeps);
    const out = svc.explainRetrieval(buildRun());
    expect(out.warnings[0]).toContain('Kaynak desteği zayıf');
    expect(out.warnings[1]).toContain('Kaynak güncel değil');
    expect(out.summary).toContain('sonuç');
  });

  it('uses English labels when language is en', () => {
    const svc = new RetrievalService(noopDeps);
    const out = svc.explainRetrieval(buildRun(), { language: 'en' });
    expect(out.warnings[0]).toContain('Weak source support');
    expect(out.warnings[1]).toContain('Outdated source');
    expect(out.summary).toContain('results');
  });
});
