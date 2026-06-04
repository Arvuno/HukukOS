/**
 * RetrievalCandidateRow — pipeline-internal currency.
 *
 * Lives between `normalize` (which produces it from adapter hits) and
 * `score` (which produces the public `RetrievalResultRow`). Consumers
 * outside `packages/rag` should never import this; they should use
 * `RetrievalResultRow` from `types/result.ts`.
 */
export type RetrievalSurface = 'fts' | 'vector' | 'source-adapter' | 'reranked' | 'expanded';

export interface RetrievalCandidateSourceMeta {
  isActive: boolean;
  sourceType: string;
  authority?: string;
  authorityId?: string;
  canonicalUrl?: string;
  officialIdentifier?: string;
  /** Court decisions: true if binding precedent, false/undefined if persuasive. */
  binding?: boolean;
}

export interface RetrievalCandidateRow {
  sourceId: string;
  documentId?: string;
  chunkId?: string;
  precedentId?: string;
  kind: 'legislation' | 'precedent';

  title: string;
  text: string;
  headingPath: string[];
  articleNumber?: string;
  court?: string;
  chamber?: string;

  publishedAt?: Date;
  effectiveTo?: Date | null;
  sourceMeta: RetrievalCandidateSourceMeta;

  /** Per-surface score; multiple entries when several adapters produced this candidate. */
  perSurfaceScore: Partial<Record<RetrievalSurface, number>>;
  surface: RetrievalSurface[];

  /** Re-ranker score (if reranker ran). */
  rerankerScore?: number;
}
