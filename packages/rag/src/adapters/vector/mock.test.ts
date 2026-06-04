import { describe, it, expect } from 'vitest';
import { MockVectorSearchAdapter } from './mock.js';
import type { VectorSearchHit } from './types.js';

function hit(over: Partial<VectorSearchHit>): VectorSearchHit {
  return {
    sourceId: 'tr-mevzuat', documentId: 'd1', chunkId: 'c1', score: 0.5,
    text: 'x', headingPath: [], sourceMeta: { isActive: true },
    ...over,
  };
}

describe('MockVectorSearchAdapter', () => {
  it('ranks by cosine similarity', async () => {
    const a = new MockVectorSearchAdapter(3);
    a.seed([
      { id: 'a', vector: [1, 0, 0], hit: hit({ chunkId: 'a' }) },
      { id: 'b', vector: [0, 1, 0], hit: hit({ chunkId: 'b' }) },
    ]);
    const r = await a.search({ vector: [1, 0, 0], limit: 1 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value[0]?.chunkId).toBe('a');
  });

  it('respects minScore', async () => {
    const a = new MockVectorSearchAdapter(2);
    a.seed([{ id: 'a', vector: [1, 0], hit: hit({ chunkId: 'a' }) }]);
    const r = await a.search({ vector: [0, 1], minScore: 0.5 });
    if (r.ok) expect(r.value).toEqual([]);
  });

  it('filters by sourceIds', async () => {
    const a = new MockVectorSearchAdapter(2);
    a.seed([
      { id: 'a', vector: [1, 0], hit: hit({ sourceId: 'x', chunkId: 'x1' }) },
      { id: 'b', vector: [1, 0], hit: hit({ sourceId: 'y', chunkId: 'y1' }) },
    ]);
    const r = await a.search({ vector: [1, 0], sourceIds: ['y'] });
    if (r.ok) expect(r.value[0]?.sourceId).toBe('y');
  });
});
