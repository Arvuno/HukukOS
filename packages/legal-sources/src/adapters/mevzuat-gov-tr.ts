import { ok, type Result } from '@hukukos/core';
import type { ArticleRef, CaseDecision, LegalPassage, StatuteRef } from '@hukukos/legal-dsl';
import type { LegalSourceAdapter } from '../adapter.js';
import type { Logger } from 'pino';

/**
 * MevzuatAdapter
 *
 * Adapter for mevzuat.gov.tr — the official legislative database of Türkiye.
 *
 * NOTE: This is a stub. The real implementation will:
 *  - use the mevzuat.gov.tr API once an API key is provisioned,
 *  - cache responses in PostgreSQL or a KV store,
 *  - respect rate limits,
 *  - map results to the `LegalPassage` shape with verbatim quotes.
 *
 * For now, the stub returns empty results with a logger warning. Always
 * provide a FixtureAdapter as fallback in the registry.
 */
export class MevzuatAdapter implements LegalSourceAdapter {
  public readonly id = 'mevzuat-gov-tr';
  public readonly displayName = 'mevzuat.gov.tr';
  public readonly requiresNetwork = true;

  constructor(private readonly logger: Logger) {}

  async health(): Promise<Result<{ ok: true; latencyMs: number }, never>> {
    // TODO(legal-sources): ping mevzuat.gov.tr/health or a known-stable URL.
    this.logger.warn({ source: this.id }, 'MevzuatAdapter.health is a stub');
    return ok({ ok: true, latencyMs: 0 });
  }

  async search(): Promise<Result<LegalPassage[], never>> {
    // TODO(legal-sources): implement mevzuat.gov.tr full-text search.
    this.logger.warn({ source: this.id }, 'MevzuatAdapter.search is a stub');
    return ok([]);
  }

  async getStatute(_ref: StatuteRef): Promise<Result<LegalPassage[], never>> {
    // TODO(legal-sources): implement statute fetch.
    return ok([]);
  }

  async getArticle(_ref: ArticleRef): Promise<Result<LegalPassage, never>> {
    // TODO(legal-sources): implement article fetch.
    throw new Error('MevzuatAdapter.getArticle is not yet implemented');
  }

  async searchCases(): Promise<Result<CaseDecision[], never>> {
    // Mevzuat does not host case law.
    return ok([]);
  }
}
