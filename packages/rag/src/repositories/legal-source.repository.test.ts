import { describe, it, expect } from 'vitest';
import { LegalSourceRepository } from './legal-source.repository.js';
import type { Database } from '@hukukos/database';

const fakeDb = {
  select: () => ({
    from: () => ({
      where: () => ({
        limit: async () => [{ id: 'doc-1', sourceId: 's', sourceType: 'kanun', title: 't', canonicalUrl: null, officialIdentifier: '6098', publishedAt: new Date(), effectiveFrom: null, effectiveTo: null, checksum: null, metadata: {}, createdAt: new Date(), updatedAt: new Date() }],
      }),
    }),
  }),
} as unknown as Database;

describe('LegalSourceRepository', () => {
  it('listSources wraps a DB query into Result', async () => {
    const r = new LegalSourceRepository(fakeDb);
    const result = await r.listSources();
    expect(result.ok).toBe(true);
  });

  it('listDocuments wraps a DB query into Result', async () => {
    const r = new LegalSourceRepository(fakeDb);
    const result = await r.listDocuments('s');
    expect(result.ok).toBe(true);
  });

  it('getDocument returns a document or null', async () => {
    const r = new LegalSourceRepository(fakeDb);
    const result = await r.getDocument('doc-1');
    expect(result.ok).toBe(true);
  });

  it('listChunks handles a missing document gracefully', async () => {
    const r = new LegalSourceRepository(fakeDb);
    const result = await r.listChunks('doc-x');
    expect(result.ok).toBe(true);
    if (result.ok) expect(Array.isArray(result.value)).toBe(true);
  });
});
