import type { Result } from '@hukukos/core';
import { SourceUnavailableError } from '@hukukos/core';

export interface FullTextHitSourceMeta {
  isActive: boolean;
  authority?: string;
  canonicalUrl?: string;
  officialIdentifier?: string;
}

export interface FullTextHit {
  sourceId: string;
  documentId: string;
  chunkId: string;
  /** 0..1. */
  score: number;
  /** Verbatim chunk text. */
  text: string;
  headingPath: string[];
  articleNumber?: string;
  publishedAt?: Date;
  effectiveTo?: Date | null;
  sourceMeta: FullTextHitSourceMeta;
}

export interface FullTextQuery {
  query: string;
  limit?: number;
  sourceIds?: string[];
  documentKind?: 'statute' | 'regulation' | 'decision' | 'guidance' | 'any';
  publishedAfter?: string;
}

export interface FullTextSearchAdapter {
  readonly id: string;
  search(q: FullTextQuery): Promise<Result<FullTextHit[], SourceUnavailableError>>;
}
