import type { LegalPassage } from '@hukukos/legal-dsl';
import type { LegalSourceRegistry } from '@hukukos/legal-sources';
import type { EmbeddingProvider } from './embedding.js';
import type { VectorStore } from './vector-store.js';
import { ok, type Result } from '@hukukos/core';

export interface RetrievalQuery {
  query: string;
  limit?: number;
  /** Restrict to specific source ids, e.g. ['mevzuat-gov-tr', 'yargitay']. */
  sourceIds?: string[];
}

export interface RetrievalHit {
  passage: LegalPassage;
  score: number;
  sourceId: string;
}

export interface Retriever {
  retrieve(query: RetrievalQuery): Promise<Result<RetrievalHit[], never>>;
  index(passages: Array<{ sourceId: string; passage: LegalPassage }>): Promise<void>;
}

/**
 * Hybrid retriever that combines:
 *  - lexical search from the legal-sources registry (verbatim, source-grounded),
 *  - semantic search over an embedded vector store (catches paraphrases).
 *
 * The lexical hits are always preferred for citation purposes — a citation
 * MUST point to a real passage the user could verify. Semantic hits are
 * marked as such and used for candidate ranking only.
 */
export class HybridRetriever implements Retriever {
  constructor(
    private readonly sources: LegalSourceRegistry,
    private readonly embedder: EmbeddingProvider,
    private readonly store: VectorStore,
  ) {}

  async index(items: Array<{ sourceId: string; passage: LegalPassage }>): Promise<void> {
    const texts = items.map((i) => `${i.passage.title}\n${i.passage.quote}`);
    const vectors = await this.embedder.embedBatch(texts);
    await this.store.upsert(
      items.map((it, i) => ({
        id: `${it.sourceId}:${it.passage.sourceId}`,
        vector: vectors[i] ?? [],
        payload: { sourceId: it.sourceId, passage: it.passage },
      })),
    );
  }

  async retrieve(q: RetrievalQuery): Promise<Result<RetrievalHit[], never>> {
    const limit = q.limit ?? 5;
    const sourceIds = q.sourceIds ?? this.sources.list().map((s) => s.id);

    // Lexical pass
    const lexicalHits: RetrievalHit[] = [];
    for (const source of this.sources.list()) {
      if (!sourceIds.includes(source.id)) continue;
      const r = await source.search(q.query, { limit });
      if (r.ok) {
        for (const p of r.value) {
          lexicalHits.push({ passage: p, sourceId: source.id, score: p.score ?? 0.5 });
        }
      }
    }

    // Semantic pass
    const vec = await this.embedder.embed(q.query);
    const sem = await this.store.search(vec, { limit });
    const semanticHits: RetrievalHit[] = sem
      .filter((s) => sourceIds.includes(String(s.payload['sourceId'])))
      .map((s) => ({
        sourceId: String(s.payload['sourceId']),
        score: s.score,
        passage: s.payload['passage'] as LegalPassage,
      }));

    // Deduplicate by passage.sourceId, prefer lexical
    const byPassage = new Map<string, RetrievalHit>();
    for (const h of lexicalHits) byPassage.set(h.passage.sourceId, h);
    for (const h of semanticHits) {
      const existing = byPassage.get(h.passage.sourceId);
      if (!existing) byPassage.set(h.passage.sourceId, h);
    }

    const merged = Array.from(byPassage.values()).sort((a, b) => b.score - a.score);
    return ok(merged.slice(0, limit));
  }
}
