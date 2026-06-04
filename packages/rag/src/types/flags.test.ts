import { describe, it, expect } from 'vitest';
import { CONFIDENCE_FLAGS, type ConfidenceFlag, type ConfidenceReport } from './flags.js';

describe('CONFIDENCE_FLAGS', () => {
  it('lists exactly the 6 flags the spec defines', () => {
    expect(CONFIDENCE_FLAGS).toEqual([
      'weak_source_support',
      'outdated_source',
      'conflicting_source',
      'missing_direct_precedent',
      'unofficial_source',
      'low_confidence',
    ]);
  });

  it('is a const tuple usable as a type', () => {
    const f: ConfidenceFlag = 'low_confidence';
    expect(f).toBe('low_confidence');
  });
});

describe('ConfidenceReport', () => {
  it('accepts an empty report', () => {
    const r: ConfidenceReport = { flags: [], evidence: {}, confidenceScore: 1 };
    expect(r.confidenceScore).toBe(1);
  });

  it('accepts a flagged report with evidence', () => {
    const r: ConfidenceReport = {
      flags: ['outdated_source'],
      evidence: { outdated_source: 'effective 1990-01-01, current 2026' },
      confidenceScore: 0.85,
    };
    expect(r.flags).toHaveLength(1);
  });
});
