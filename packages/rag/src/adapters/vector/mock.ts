import { ok, type Result, SourceUnavailableError } from '@hukukos/core';
import type { VectorSearchAdapter, VectorSearchHit, VectorSearchQuery } from './types.js';

export interface MockVectorItem {
  id: string;
  vector: number[];
  hit: VectorSearchHit;
}

function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    const av = a[i] ?? 0, bv = b[i] ?? 0;
    dot += av * bv; na += av * av; nb += bv * bv;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-12);
}

export class MockVectorSearchAdapter implements VectorSearchAdapter {
  readonly id = 'mock-vector';
  readonly dimensions: number;
  private readonly items: MockVectorItem[] = [];

  constructor(dimensions = 256) {
    this.dimensions = dimensions;
  }

  seed(items: MockVectorItem[]): void {
    this.items.push(...items);
  }

  async search(q: VectorSearchQuery): Promise<Result<VectorSearchHit[], SourceUnavailableError>> {
    const limit = q.limit ?? 10;
    const minScore = q.minScore ?? 0;
    const allowed = q.sourceIds ? new Set(q.sourceIds) : null;
    const out: Array<{ score: number; hit: VectorSearchHit }> = [];
    for (const it of this.items) {
      if (allowed && !allowed.has(it.hit.sourceId)) continue;
      const s = cosine(q.vector, it.vector);
      if (s >= minScore) out.push({ score: s, hit: it.hit });
    }
    out.sort((a, b) => b.score - a.score);
    return ok(out.slice(0, limit).map(({ score, hit }) => ({ ...hit, score })));
  }
}
