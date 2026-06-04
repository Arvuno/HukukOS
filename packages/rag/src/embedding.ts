/**
 * Embedding provider abstraction.
 *
 * Concrete implementations wrap an external API (Anthropic, OpenAI, Cohere,
 * Voyage, etc.) or a local model. The interface is intentionally minimal.
 */
export interface EmbeddingProvider {
  readonly id: string;
  readonly dimensions: number;
  /** Embed a single text. Implementations may batch internally. */
  embed(text: string): Promise<number[]>;
  /** Embed a batch. Default implementation maps over `embed`. */
  embedBatch(texts: string[]): Promise<number[][]>;
}

export class HashEmbeddingProvider implements EmbeddingProvider {
  readonly id = 'hash-embedding';
  readonly dimensions: number;

  constructor(dimensions = 256) {
    this.dimensions = dimensions;
  }

  async embed(text: string): Promise<number[]> {
    // Deterministic, dependency-free embedding for development and tests.
    // NEVER use for real retrieval quality.
    const vec = new Array<number>(this.dimensions).fill(0);
    const normalized = text.toLowerCase();
    for (let i = 0; i < normalized.length; i++) {
      const c = normalized.charCodeAt(i);
      const idx = (c * 31 + i) % this.dimensions;
      vec[idx] = (vec[idx] ?? 0) + 1;
    }
    let norm = 0;
    for (const v of vec) norm += v * v;
    norm = Math.sqrt(norm) || 1;
    return vec.map((v) => v / norm);
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return Promise.all(texts.map((t) => this.embed(t)));
  }
}
