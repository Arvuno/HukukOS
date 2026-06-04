import { ok, type Result, SourceUnavailableError } from '@hukukos/core';
import type { FullTextHit, FullTextQuery, FullTextSearchAdapter } from './types.js';

export class InMemoryFullTextSearchAdapter implements FullTextSearchAdapter {
  readonly id = 'in-memory-fts';
  private readonly items: FullTextHit[] = [];

  seed(hits: FullTextHit[]): void {
    this.items.push(...hits);
  }

  async search(q: FullTextQuery): Promise<Result<FullTextHit[], SourceUnavailableError>> {
    try {
      const needle = q.query.toLowerCase();
      const limit = q.limit ?? 10;
      const allowedSources = q.sourceIds ? new Set(q.sourceIds) : null;
      const publishedAfterMs = q.publishedAfter ? new Date(q.publishedAfter).getTime() : null;
      const out: FullTextHit[] = [];
      for (const h of this.items) {
        if (allowedSources && !allowedSources.has(h.sourceId)) continue;
        if (publishedAfterMs && h.publishedAt && h.publishedAt.getTime() < publishedAfterMs) continue;
        const text = h.text.toLowerCase();
        if (text.includes(needle)) {
          out.push({ ...h, score: 0.5 + Math.min(0.5, text.split(needle).length - 1) * 0.1 });
        }
      }
      out.sort((a, b) => b.score - a.score);
      return ok(out.slice(0, limit));
    } catch (_e) {
      // Spec: in-memory cannot fail; return empty on bug.
      return ok([]);
    }
  }
}
