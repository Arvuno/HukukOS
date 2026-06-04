import { describe, it, expect } from 'vitest';
import { InMemoryVectorStore } from './vector-store';

describe('InMemoryVectorStore', () => {
  it('upserts and retrieves by cosine similarity', async () => {
    const store = new InMemoryVectorStore();
    await store.upsert([
      { id: 'a', vector: [1, 0, 0], payload: { tag: 'a' } },
      { id: 'b', vector: [0, 1, 0], payload: { tag: 'b' } },
      { id: 'c', vector: [0.9, 0.1, 0], payload: { tag: 'c' } },
    ]);
    const hits = await store.search([1, 0, 0], { limit: 2 });
    expect(hits[0]?.id).toBe('a');
    expect(hits[1]?.id).toBe('c');
  });

  it('respects minScore', async () => {
    const store = new InMemoryVectorStore();
    await store.upsert([{ id: 'a', vector: [1, 0], payload: {} }]);
    const hits = await store.search([0, 1], { minScore: 0.5 });
    expect(hits).toHaveLength(0);
  });
});
