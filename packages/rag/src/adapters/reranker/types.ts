import type { Result } from '@hukukos/core';
import { SourceUnavailableError } from '@hukukos/core';
import type { RetrievalCandidateRow } from '../../retrieval-candidate.js';

export interface RerankInput {
  query: string;
  candidates: RetrievalCandidateRow[];
}

export interface RerankOutput {
  /** Same candidates, re-ordered. Their `perSurfaceScore` may be replaced. */
  reranked: RetrievalCandidateRow[];
  /** 0..1 confidence the reranker has in its own ordering. */
  confidence: number;
}

export interface RerankerAdapter {
  readonly id: string;
  rerank(input: RerankInput): Promise<Result<RerankOutput, SourceUnavailableError>>;
}
