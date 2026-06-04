import { describe, it, expect } from 'vitest';
import { RunRecorder } from './recorder.js';
import type { Clock } from '../clock.js';

const fixedClock: Clock = { now: () => new Date('2026-06-04T00:00:00.000Z') };

const baseConfig = { weights: { relevance: 0.5, authority: 0.3, freshness: 0.2 }, adapterIds: { fts: 'in-memory', vector: 'mock', reranker: 'mock' } };
const baseQuery = { original: 'x', expanded: ['x'] };

describe('RunRecorder', () => {
  it('starts a run with an id, kind, and start time', () => {
    const r = new RunRecorder(fixedClock, 'search_legislation');
    const run = r.start(baseQuery, {}, baseConfig);
    expect(run.runId).toMatch(/^run_/);
    expect(run.kind).toBe('search_legislation');
    expect(run.startedAt).toBe('2026-06-04T00:00:00.000Z');
  });

  it('records a step and appends to the run', async () => {
    const r = new RunRecorder(fixedClock, 'search_legislation');
    r.start(baseQuery, {}, baseConfig);
    await r.record('fts_search', { in: 1, out: 8, dropped: 0 }, 'FTS returned 8 hits');
    const run = r.flush();
    expect(run.steps).toHaveLength(1);
    expect(run.steps[0]?.stage).toBe('fts_search');
    expect(run.steps[0]?.explanation).toBe('FTS returned 8 hits');
  });

  it('finishes the run with finishedAt and durationMs', async () => {
    let t = 0;
    const steppingClock: Clock = { now: () => new Date(`2026-06-04T00:00:${String(t).padStart(2, '0')}.000Z`) };
    const r = new RunRecorder(steppingClock, 'search_legislation');
    r.start(baseQuery, {}, baseConfig);
    t = 30;
    await r.record('fts_search', { in: 1, out: 8, dropped: 0 }, 'FTS');
    r.finish({ flags: [], evidence: {}, confidenceScore: 1 }, []);
    const run = r.flush();
    expect(run.finishedAt).toBe('2026-06-04T00:00:30.000Z');
    expect(run.durationMs).toBe(30_000);
  });

  it('throws when record() is called before start()', async () => {
    const r = new RunRecorder(fixedClock, 'search_legislation');
    await expect(r.record('fts_search', { in: 0, out: 0, dropped: 0 }, 'x')).rejects.toThrow(/start/);
  });

  it('throws when finish() is called before start()', () => {
    const r = new RunRecorder(fixedClock, 'search_legislation');
    expect(() => r.finish({ flags: [], evidence: {}, confidenceScore: 1 }, [])).toThrow(/start/);
  });

  it('throws when flush() is called before start()', () => {
    const r = new RunRecorder(fixedClock, 'search_legislation');
    expect(() => r.flush()).toThrow(/start/);
  });
});
