import type { Result } from '@hukukos/core';
import { SourceUnavailableError } from '@hukukos/core';

export interface VectorSearchHitSourceMeta {
  isActive: boolean;
  authority?: string;
  canonicalUrl?: string;
  officialIdentifier?: string;
}

export interface VectorSearchHit {
  sourceId: string;
  documentId: string;
  chunkId: string;
  /** 0..1 cosine. */
  score: number;
  text: string;
  headingPath: string[];
  articleNumber?: string;
  publishedAt?: Date;
  effectiveTo?: Date | null;
  sourceMeta: VectorSearchHitSourceMeta;
}

export interface VectorSearchQuery {
  vector: number[];
  limit?: number;
  minScore?: number;
  sourceIds?: string[];
  documentKind?: 'statute' | 'regulation' | 'decision' | 'guidance' | 'any';
}

export interface VectorSearchAdapter {
  readonly id: string;
  readonly dimensions: number;
  search(q: VectorSearchQuery): Promise<Result<VectorSearchHit[], SourceUnavailableError>>;
}
