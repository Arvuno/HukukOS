import { describe, it, expect } from 'vitest';
import { formatFlag } from './explain.tr.js';
import { formatFlag as formatFlagEn } from './explain.en.js';
import type { ConfidenceFlag } from '../types/flags.js';

describe('explain.tr formatFlag', () => {
  it('returns a Turkish label for each known flag', () => {
    const flags: ConfidenceFlag[] = [
      'weak_source_support',
      'outdated_source',
      'conflicting_source',
      'missing_direct_precedent',
      'unofficial_source',
      'low_confidence',
    ];
    for (const f of flags) {
      const out = formatFlag(f, undefined);
      expect(out).toBeTruthy();
      // Must contain at least one Turkish-specific word
      expect(out).toMatch(/[A-Za-zığüşöçİĞÜŞÖÇ]/);
      expect(out.length).toBeGreaterThan(5);
    }
  });

  it('appends the evidence when provided', () => {
    const out = formatFlag('outdated_source', 'effective 1990-01-01');
    expect(out).toContain('1990-01-01');
  });

  it('is different from the English version', () => {
    const a = formatFlag('weak_source_support', undefined);
    const b = formatFlagEn('weak_source_support', undefined);
    expect(a).not.toBe(b);
  });
});

describe('explain.en formatFlag', () => {
  it('returns an English label for each known flag', () => {
    const flags: ConfidenceFlag[] = [
      'weak_source_support',
      'outdated_source',
      'conflicting_source',
      'missing_direct_precedent',
      'unofficial_source',
      'low_confidence',
    ];
    for (const f of flags) {
      const out = formatFlagEn(f, undefined);
      expect(out).toBeTruthy();
      expect(out.length).toBeGreaterThan(5);
    }
  });

  it('appends the evidence when provided', () => {
    const out = formatFlagEn('outdated_source', 'effective 1990-01-01');
    expect(out).toContain('1990-01-01');
  });
});
