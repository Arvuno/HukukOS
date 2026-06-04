import { ok, type Result } from '@hukukos/core';
import type { ArticleRef, CaseDecision, LegalPassage, StatuteRef } from '@hukukos/legal-dsl';
import type { LegalSourceAdapter } from '../adapter.js';
import type { Logger } from 'pino';

/**
 * DanistayAdapter — stub for the Council of State (Danıştay) decisions.
 *
 * TODO(legal-sources): implement using the Danıştay open data portal.
 */
export class DanistayAdapter implements LegalSourceAdapter {
  public readonly id = 'danistay';
  public readonly displayName = 'Danıştay';
  public readonly requiresNetwork = true;

  constructor(private readonly logger: Logger) {}

  async health(): Promise<Result<{ ok: true; latencyMs: number }, never>> {
    this.logger.warn({ source: this.id }, 'DanistayAdapter.health is a stub');
    return ok({ ok: true, latencyMs: 0 });
  }

  async search(): Promise<Result<LegalPassage[], never>> {
    return ok([]);
  }
  async getStatute(_ref: StatuteRef): Promise<Result<LegalPassage[], never>> {
    return ok([]);
  }
  async getArticle(_ref: ArticleRef): Promise<Result<LegalPassage, never>> {
    throw new Error('DanistayAdapter does not index articles');
  }
  async searchCases(): Promise<Result<CaseDecision[], never>> {
    return ok([]);
  }
}
