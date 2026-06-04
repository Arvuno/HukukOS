import { describe, it, expect } from 'vitest';
import { scoreComposite, COMPOSITE_WEIGHTS } from './composite.js';

describe('scoreComposite', () => {
  it('weights relevance 0.50, authority 0.30, freshness 0.20 (sum=1)', () => {
    expect(COMPOSITE_WEIGHTS.relevance).toBe(0.5);
    expect(COMPOSITE_WEIGHTS.authority).toBe(0.3);
    expect(COMPOSITE_WEIGHTS.freshness).toBe(0.2);
    const sum =
      COMPOSITE_WEIGHTS.relevance + COMPOSITE_WEIGHTS.authority + COMPOSITE_WEIGHTS.freshness;
    expect(sum).toBeCloseTo(1, 6);
  });

  it('blends three scores with the configured weights', () => {
    // 1.0 * 0.5 + 1.0 * 0.3 + 1.0 * 0.2 = 1.0
    expect(scoreComposite({ relevance: 1, authority: 1, freshness: 1 })).toBeCloseTo(1, 6);
    // 0.0 * 0.5 + 0.0 * 0.3 + 0.0 * 0.2 = 0
    expect(scoreComposite({ relevance: 0, authority: 0, freshness: 0 })).toBe(0);
    // 0.5 * 0.5 + 0.5 * 0.3 + 0.5 * 0.2 = 0.5
    expect(scoreComposite({ relevance: 0.5, authority: 0.5, freshness: 0.5 })).toBeCloseTo(0.5, 6);
  });

  it('respects the exact weights (relevance dominates authority, authority dominates freshness)', () => {
    const r = scoreComposite({ relevance: 1, authority: 0, freshness: 0 });
    const a = scoreComposite({ relevance: 0, authority: 1, freshness: 0 });
    const f = scoreComposite({ relevance: 0, authority: 0, freshness: 1 });
    expect(r).toBeGreaterThan(a);
    expect(a).toBeGreaterThan(f);
    expect(r).toBeCloseTo(0.5, 6);
    expect(a).toBeCloseTo(0.3, 6);
    expect(f).toBeCloseTo(0.2, 6);
  });

  it('produces a typical kanun score: relevance=0.8, authority=1.0, freshness=0.5', () => {
    // 0.8*0.5 + 1.0*0.3 + 0.5*0.2 = 0.4 + 0.3 + 0.1 = 0.8
    expect(scoreComposite({ relevance: 0.8, authority: 1.0, freshness: 0.5 })).toBeCloseTo(0.8, 6);
  });

  it('clamps to [0, 1] when inputs are out of range', () => {
    expect(scoreComposite({ relevance: 2, authority: 2, freshness: 2 })).toBeLessThanOrEqual(1);
    expect(scoreComposite({ relevance: -1, authority: -1, freshness: -1 })).toBeGreaterThanOrEqual(0);
  });
});
