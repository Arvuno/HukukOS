import { ok, type Result, SourceUnavailableError } from '@hukukos/core';
import type { RerankInput, RerankOutput, RerankerAdapter } from './types.js';

export class MockRerankerAdapter implements RerankerAdapter {
  readonly id = 'mock-reranker';

  async rerank(input: RerankInput): Promise<Result<RerankOutput, SourceUnavailableError>> {
    return ok({ reranked: [...input.candidates], confidence: 0.5 });
  }
}
