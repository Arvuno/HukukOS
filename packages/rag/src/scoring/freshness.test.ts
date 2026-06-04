import { describe, it, expect } from 'vitest';
import { scoreFreshness } from './freshness.js';
import type { RetrievalCandidateRow } from '../retrieval-candidate.js';
import type { Clock } from '../clock.js';

const NOW = new Date('2026-06-04T00:00:00Z');
const clock: Clock = { now: () => NOW };

function years(n: number, base: Date = NOW): Date {
  return new Date(base.getTime() - n * 365.25 * 24 * 60 * 60 * 1000);
}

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

describe('scoreFreshness', () => {
  it('returns 1.0 when publishedAt is now', () => {
    expect(scoreFreshness(cand({ publishedAt: NOW }), clock)).toBeCloseTo(1.0, 5);
  });

  it('returns ~0.5 when age is 5 years (half-life)', () => {
    expect(scoreFreshness(cand({ publishedAt: years(5) }), clock)).toBeCloseTo(0.5, 2);
  });

  it('returns ~0.25 when age is 10 years (two half-lives)', () => {
    expect(scoreFreshness(cand({ publishedAt: years(10) }), clock)).toBeCloseTo(0.25, 2);
  });

  it('returns 0.5 (neutral) when publishedAt is missing', () => {
    expect(scoreFreshness(cand({}), clock)).toBe(0.5);
  });

  it('clamps to 1.0 when publishedAt is in the future', () => {
    const future = new Date(NOW.getTime() + 365.25 * 24 * 60 * 60 * 1000);
    expect(scoreFreshness(cand({ publishedAt: future }), clock)).toBe(1.0);
  });

  it('monotonically decreases as age increases', () => {
    const a = scoreFreshness(cand({ publishedAt: years(1) }), clock);
    const b = scoreFreshness(cand({ publishedAt: years(3) }), clock);
    const c = scoreFreshness(cand({ publishedAt: years(7) }), clock);
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
  });

  it('clamps to [0, 1]', () => {
    const s = scoreFreshness(cand({ publishedAt: years(50) }), clock);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(1);
  });

  it('uses a custom clock when injected', () => {
    const custom: Clock = { now: () => new Date('2030-01-01T00:00:00Z') };
    const old = new Date('2020-01-01T00:00:00Z');
    // 10 years from 2030-01-01 → ~0.25
    expect(scoreFreshness(cand({ publishedAt: old }), custom)).toBeCloseTo(0.25, 2);
  });
});
