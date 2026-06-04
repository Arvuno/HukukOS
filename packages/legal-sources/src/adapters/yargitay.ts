import { ok, type Result } from '@hukukos/core';
import type { ArticleRef, CaseDecision, LegalPassage, StatuteRef } from '@hukukos/legal-dsl';
import type { LegalSourceAdapter } from '../adapter.js';
import type { Logger } from 'pino';

/**
 * YargitayAdapter — stub for the Court of Cassation (Yargıtay) decisions.
 *
 * TODO(legal-sources): implement using the Yargıtay open data portal or
 * a licensed provider. Always quote verbatim; never paraphrase holdings.
 */
export class YargitayAdapter implements LegalSourceAdapter {
  public readonly id = 'yargitay';
  public readonly displayName = 'Yargıtay';
  public readonly requiresNetwork = true;

  constructor(private readonly logger: Logger) {}

  async health(): Promise<Result<{ ok: true; latencyMs: number }, never>> {
    this.logger.warn({ source: this.id }, 'YargitayAdapter.health is a stub');
    return ok({ ok: true, latencyMs: 0 });
  }

  async search(_query: string, _opts?: { limit?: number }): Promise<Result<LegalPassage[], never>> {
    return ok([]);
  }

  async getStatute(_ref: StatuteRef): Promise<Result<LegalPassage[], never>> {
    return ok([]);
  }

  async getArticle(_ref: ArticleRef): Promise<Result<LegalPassage, never>> {
    throw new Error('YargitayAdapter does not index articles');
  }

  async searchCases(_query: string, _opts?: { limit?: number }): Promise<Result<CaseDecision[], never>> {
    return ok([]);
  }
}
