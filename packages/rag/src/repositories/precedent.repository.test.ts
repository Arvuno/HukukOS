import { describe, it, expect } from 'vitest';
import { PrecedentRepository } from './precedent.repository.js';
import type { Database } from '@hukukos/database';

const fakeDb = {
  select: () => ({
    from: () => ({
      where: () => ({
        orderBy: () => ({
          limit: async () => [{ id: 'p1', court: 'yargitay', decisionNumber: '2020/1', caseNumber: null, decisionDate: new Date(), title: 'X kararı', summary: null, fullText: null, canonicalUrl: null, metadata: {} }],
        }),
      }),
    }),
  }),
} as unknown as Database;

describe('PrecedentRepository', () => {
  it('search returns precedents', async () => {
    const r = new PrecedentRepository(fakeDb);
    const out = await r.search({ court: 'yargitay' });
    expect(out.ok).toBe(true);
  });

  it('byIds with empty list returns ok([])', async () => {
    const r = new PrecedentRepository(fakeDb);
    const out = await r.byIds([]);
    expect(out.ok).toBe(true);
    if (out.ok) expect(out.value).toEqual([]);
  });
});
