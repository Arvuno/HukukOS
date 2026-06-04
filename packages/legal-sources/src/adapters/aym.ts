import { ok, type Result } from '@hukukos/core';
import type { ArticleRef, CaseDecision, LegalPassage, StatuteRef } from '@hukukos/legal-dsl';
import type { LegalSourceAdapter } from '../adapter.js';
import type { Logger } from 'pino';

/**
 * AymAdapter — stub for the Constitutional Court of Türkiye (AYM).
 *
 * TODO(legal-sources): implement using the AYM decision search.
 */
export class AymAdapter implements LegalSourceAdapter {
  public readonly id = 'aym';
  public readonly displayName = 'Anayasa Mahkemesi';
  public readonly requiresNetwork = true;

  constructor(private readonly logger: Logger) {}

  async health(): Promise<Result<{ ok: true; latencyMs: number }, never>> {
    this.logger.warn({ source: this.id }, 'AymAdapter.health is a stub');
    return ok({ ok: true, latencyMs: 0 });
  }

  async search(): Promise<Result<LegalPassage[], never>> {
    return ok([]);
  }
  async getStatute(_ref: StatuteRef): Promise<Result<LegalPassage[], never>> {
    return ok([]);
  }
  async getArticle(_ref: ArticleRef): Promise<Result<LegalPassage, never>> {
    throw new Error('AymAdapter does not index articles');
  }
  async searchCases(): Promise<Result<CaseDecision[], never>> {
    return ok([]);
  }
}
