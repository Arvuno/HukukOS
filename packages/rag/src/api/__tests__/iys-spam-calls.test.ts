import { describe, it, expect } from 'vitest';
import { buildService } from './helpers.js';
import { buildIysSpamCallsMatter } from './fixtures/iys-matter.js';

describe('IYS spam calls matter', () => {
  it('retrieveForMatter surfaces IYS-relevant chunks', async () => {
    const { svc } = buildService({
      ftsHits: [{
        sourceId: 'tr-mevzuat-eticaret',
        documentId: 'd',
        chunkId: 'c',
        score: 0.5,
        text: 'Ticari elektronik iletişim için alıcının önceden onayı gerekir',
        headingPath: ['Madde 6'],
        articleNumber: '6',
        sourceMeta: {
          isActive: true,
          officialIdentifier: '6563',
        },
      }],
    });
    const r = await svc.retrieveForMatter(buildIysSpamCallsMatter());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Expansion should add IYS-related terms
    expect(r.value.run.query.expanded.length).toBeGreaterThan(1);
    // The seeded chunk matches "ticari elektronik ileti" via expansion
    expect(r.value.rows.length).toBeGreaterThan(0);
  });
});
