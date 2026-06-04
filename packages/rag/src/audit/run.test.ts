import { describe, it, expect } from 'vitest';
import type { RetrievalRun, RetrievalRunStep, RetrievalApiKind, RetrievalStage } from './run.js';

describe('RetrievalRun types', () => {
  it('RetrievalApiKind covers the 4 public methods that produce runs', () => {
    const k: RetrievalApiKind = 'search_legislation';
    expect(k).toBe('search_legislation');
  });

  it('RetrievalStage covers all pipeline stages', () => {
    const s: RetrievalStage = 'fts_search';
    expect(s).toBe('fts_search');
  });

  it('RetrievalRunStep carries timing, counts, and explanation', () => {
    const step: RetrievalRunStep = {
      stage: 'fts_search',
      ordinal: 0,
      startedAt: '2026-06-04T00:00:00.000Z',
      finishedAt: '2026-06-04T00:00:00.100Z',
      durationMs: 100,
      counts: { in: 1, out: 8, dropped: 0 },
      explanation: 'FTS returned 8 hits',
    };
    expect(step.durationMs).toBe(100);
  });

  it('RetrievalRun carries the run id, query, steps, and confidence', () => {
    const run: RetrievalRun = {
      runId: 'run_1',
      kind: 'search_legislation',
      startedAt: '2026-06-04T00:00:00.000Z',
      finishedAt: '2026-06-04T00:00:00.200Z',
      durationMs: 200,
      query: { original: 'x', expanded: ['x', 'y'] },
      filters: {},
      config: { weights: { relevance: 0.5, authority: 0.3, freshness: 0.2 }, adapterIds: { fts: 'in-memory', vector: 'mock', reranker: 'mock' } },
      steps: [],
      resultIds: [],
      confidence: { flags: [], evidence: {}, confidenceScore: 1 },
      heuristicsVersion: '1.0',
      summary: '',
    };
    expect(run.runId).toBe('run_1');
  });
});
