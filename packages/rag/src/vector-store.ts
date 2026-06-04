/**
 * Vector store abstraction.
 *
 * Real implementations: pgvector, Meilisearch, Qdrant, Pinecone, Weaviate.
 * The default in-memory implementation is for development and tests.
 */
export interface VectorHit {
  id: string;
  score: number; // higher = more similar
  payload: Record<string, unknown>;
}

export interface VectorStore {
  readonly id: string;
  upsert(items: VectorItem[]): Promise<void>;
  search(vector: number[], opts?: VectorSearchOptions): Promise<VectorHit[]>;
  delete(ids: string[]): Promise<void>;
}

export interface VectorItem {
  id: string;
  vector: number[];
  payload: Record<string, unknown>;
}

export interface VectorSearchOptions {
  limit?: number;
  minScore?: number;
}

function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new Error('cosine: dimension mismatch');
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-12);
}

export class InMemoryVectorStore implements VectorStore {
  readonly id = 'in-memory';
  private readonly items = new Map<string, { vector: number[]; payload: Record<string, unknown> }>();

  async upsert(items: VectorItem[]): Promise<void> {
    for (const it of items) this.items.set(it.id, { vector: it.vector, payload: it.payload });
  }

  async search(vector: number[], opts?: VectorSearchOptions): Promise<VectorHit[]> {
    const limit = opts?.limit ?? 5;
    const minScore = opts?.minScore ?? 0;
    const hits: VectorHit[] = [];
    for (const [id, { vector: v, payload }] of this.items) {
      const score = cosine(vector, v);
      if (score >= minScore) hits.push({ id, score, payload });
    }
    hits.sort((a, b) => b.score - a.score);
    return hits.slice(0, limit);
  }

  async delete(ids: string[]): Promise<void> {
    for (const id of ids) this.items.delete(id);
  }
}
