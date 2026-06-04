import { describe, it, expect } from 'vitest';
import { buildService } from './helpers.js';

describe('low confidence', () => {
  it('flags low_confidence and produces a low score when only unofficial sources match', async () => {
    // Use a family_law matter so that both `weak_source_support` AND
    // `missing_direct_precedent` trigger — two flags is enough to set
    // `low_confidence`. Seed an unofficial row so the relevance stays weak.
    const { svc } = buildService({
      ftsHits: [{
        sourceId: 'unofficial',
        documentId: 'd',
        chunkId: 'c',
        score: 0.3,
        text: 'boşanma hükmü',
        headingPath: [],
        sourceMeta: { isActive: false }, // unofficial + inactive
      }],
    });
    const matter = {
      id: 'mtr_low_1',
      schemaVersion: '1.0',
      jurisdiction: 'TR',
      createdAt: '2026-06-04T00:00:00.000Z',
      updatedAt: '2026-06-04T00:00:00.000Z',
      primaryDomain: 'family_law',
      workflow: { type: 'unspecified', state: 'intake', history: [] },
      intake: { rawInput: 'boşanma', workingTitle: 'Boşanma', summary: 'boşanma davası' },
      parties: [], facts: [], evidence: [], claims: [], issues: [], routing: [],
      legalSources: [], precedents: [], petitionSections: [], riskFlags: [],
      missingQuestions: [], outputs: [], tags: [], metadata: {},
    };
    const r = await svc.retrieveForMatter(matter as never);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.confidence.flags).toContain('low_confidence');
    expect(r.value.confidence.confidenceScore).toBeLessThanOrEqual(0.5);
  });
});
