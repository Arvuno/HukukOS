import { describe, it, expect } from 'vitest';
import { InMemoryFullTextSearchAdapter } from './in-memory.js';
import type { FullTextHit } from './types.js';

function hit(over: Partial<FullTextHit>): FullTextHit {
  return {
    sourceId: 'tr-mevzuat',
    documentId: 'd1', chunkId: 'c1', score: 0.5,
    text: 'Sözleşmenin iptali...',
    headingPath: ['Madde 11'],
    sourceMeta: { isActive: true },
    ...over,
  };
}

describe('InMemoryFullTextSearchAdapter', () => {
  it('returns hits that match a substring of the text', async () => {
    const a = new InMemoryFullTextSearchAdapter();
    a.seed([hit({ text: 'Sözleşmenin iptali', sourceId: 'a' }), hit({ text: 'Kira artışı', sourceId: 'b' })]);
    const r = await a.search({ query: 'iptal' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toHaveLength(1);
  });

  it('respects the limit option', async () => {
    const a = new InMemoryFullTextSearchAdapter();
    a.seed([hit({ text: 'a' }), hit({ text: 'a' }), hit({ text: 'a' })]);
    const r = await a.search({ query: 'a', limit: 2 });
    if (r.ok) expect(r.value.length).toBeLessThanOrEqual(2);
  });

  it('filters by sourceIds', async () => {
    const a = new InMemoryFullTextSearchAdapter();
    a.seed([hit({ text: 'a', sourceId: 'x' }), hit({ text: 'a', sourceId: 'y' })]);
    const r = await a.search({ query: 'a', sourceIds: ['x'] });
    if (r.ok) expect(r.value.map((h) => h.sourceId)).toEqual(['x']);
  });

  it('returns an empty array when nothing matches', async () => {
    const a = new InMemoryFullTextSearchAdapter();
    a.seed([hit({ text: 'foo' })]);
    const r = await a.search({ query: 'bar' });
    if (r.ok) expect(r.value).toEqual([]);
  });
});
