import { describe, it, expect } from 'vitest';
import { scoreAuthority, KNOWN_AUTHORITIES } from './authority.js';
import type { RetrievalCandidateRow, RetrievalCandidateSourceMeta } from '../retrieval-candidate.js';

/**
 * Default candidate is a fully identified kanun — it has both
 * officialIdentifier and canonicalUrl so the 0.40 missing-identifier cap
 * does not fire. Specific tests override `sourceMeta` to exercise other
 * source types and edge cases.
 */
function cand(over: Partial<RetrievalCandidateRow> = {}): RetrievalCandidateRow {
  const defaultMeta: RetrievalCandidateSourceMeta = {
    isActive: true,
    sourceType: 'kanun',
    officialIdentifier: 'Kanun No: 1',
    canonicalUrl: 'https://mevzuat.gov.tr/kanun/1',
  };
  const merged: RetrievalCandidateRow = {
    sourceId: 's', documentId: 'd', chunkId: 'c', kind: 'legislation',
    title: 't', text: 'x', headingPath: [],
    perSurfaceScore: { fts: 0.5 },
    surface: ['fts'],
    sourceMeta: defaultMeta,
  };
  if (over.sourceMeta) {
    merged.sourceMeta = { ...defaultMeta, ...over.sourceMeta };
    const { sourceMeta: _omit, ...rest } = over;
    return { ...merged, ...rest, sourceMeta: merged.sourceMeta };
  }
  return { ...merged, ...over };
}

describe('scoreAuthority', () => {
  it('returns 1.00 for kanun', () => {
    expect(scoreAuthority(cand())).toBe(1.0);
  });

  it('returns 0.95 for KHK', () => {
    expect(scoreAuthority(cand({ sourceMeta: { isActive: true, sourceType: 'khk' } }))).toBe(0.95);
  });

  it('returns 0.90 for yonetmelik', () => {
    expect(scoreAuthority(cand({ sourceMeta: { isActive: true, sourceType: 'yonetmelik' } }))).toBe(0.9);
  });

  it('returns 0.80 for teblig', () => {
    expect(scoreAuthority(cand({ sourceMeta: { isActive: true, sourceType: 'teblig' } }))).toBe(0.8);
  });

  it('returns 0.85 for binding court_decision and 0.70 for persuasive', () => {
    expect(scoreAuthority(cand({ kind: 'precedent', sourceMeta: { isActive: true, sourceType: 'court_decision', binding: true } }))).toBe(0.85);
    expect(scoreAuthority(cand({ kind: 'precedent', sourceMeta: { isActive: true, sourceType: 'court_decision', binding: false } }))).toBe(0.7);
  });

  it('returns 0.55 for other source type', () => {
    expect(scoreAuthority(cand({ sourceMeta: { isActive: true, sourceType: 'other' } }))).toBe(0.55);
  });

  it('returns 0.65 for guideline source type', () => {
    expect(scoreAuthority(cand({ sourceMeta: { isActive: true, sourceType: 'guideline' } }))).toBe(0.65);
  });

  it('returns 0.30 for unofficial source type', () => {
    expect(scoreAuthority(cand({ sourceMeta: { isActive: true, sourceType: 'unofficial' } }))).toBe(0.3);
  });

  it('forces 0.10 when source is inactive (repealed)', () => {
    expect(scoreAuthority(cand({ sourceMeta: { isActive: false, sourceType: 'kanun' } }))).toBe(0.1);
  });

  it('caps at 0.40 when both officialIdentifier and canonicalUrl are missing', () => {
    // Build a row that explicitly drops both identifiers.
    const row: RetrievalCandidateRow = {
      sourceId: 's', documentId: 'd', chunkId: 'c', kind: 'legislation',
      title: 't', text: 'x', headingPath: [],
      perSurfaceScore: { fts: 0.5 }, surface: ['fts'],
      sourceMeta: { isActive: true, sourceType: 'kanun' },
    };
    expect(scoreAuthority(row)).toBeLessThanOrEqual(0.4);
  });

  it('exports a non-empty KNOWN_AUTHORITIES list', () => {
    expect(KNOWN_AUTHORITIES.size).toBeGreaterThan(0);
  });

  it('clamps final score into [0, 1]', () => {
    const s = scoreAuthority(cand());
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(1);
  });
});
