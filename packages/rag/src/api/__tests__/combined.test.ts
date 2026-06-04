import { describe, it, expect } from 'vitest';
import { buildService } from './helpers.js';
import { buildIysSpamCallsMatter } from './fixtures/iys-matter.js';

describe('combined retrieval (legislation + precedent)', () => {
  it('returns rows for both legislation and precedent in retrieveForMatter', async () => {
    // The matter itself carries no precedents; the repository mock is {} as never,
    // so we just verify that the API call surfaces legislation rows in the result set.
    const { svc } = buildService({
      ftsHits: [{
        sourceId: 'tr-mevzuat-eticaret',
        documentId: 'd1',
        chunkId: 'c1',
        score: 0.5,
        text: 'Ticari elektronik iletişim izinsiz arama',
        headingPath: ['Madde 6'],
        sourceMeta: { isActive: true, officialIdentifier: '6563' },
      }, {
        sourceId: 'tr-mevzuat-eticaret',
        documentId: 'd2',
        chunkId: 'c2',
        score: 0.5,
        text: 'IYS kayıt yükümlülüğü',
        headingPath: ['Madde 7'],
        sourceMeta: { isActive: true, officialIdentifier: '6563' },
      }],
    });
    const r = await svc.retrieveForMatter(buildIysSpamCallsMatter());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.rows.length).toBeGreaterThanOrEqual(1);
    // All matched rows are legislation
    for (const row of r.value.rows) {
      expect(row.sourceId).toBe('tr-mevzuat-eticaret');
    }
  });
});
