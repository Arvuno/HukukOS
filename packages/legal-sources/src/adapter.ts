import type { Result } from '@hukukos/core';
import type { LegalPassage, StatuteRef, ArticleRef, CaseDecision } from '@hukukos/legal-dsl';

/**
 * A source adapter is the only allowed way to read from a Turkish legal
 * authority. Adapters must:
 *  - return `Result<T, HukukOSError>` for every read,
 *  - never invent content,
 *  - be idempotent and safe to call repeatedly,
 *  - never expose secrets in errors.
 */
export interface LegalSourceAdapter {
  /** Stable, kebab-case identifier (e.g. "mevzuat-gov-tr"). */
  readonly id: string;
  /** Human-readable display name in Turkish. */
  readonly displayName: string;
  /** Whether this adapter requires network access. */
  readonly requiresNetwork: boolean;

  /** Test a small probe to verify the source is reachable. */
  health(): Promise<Result<{ ok: true; latencyMs: number }, never>>;

  /** Search the source for passages matching a query. */
  search(query: string, opts?: { limit?: number; domain?: string }): Promise<Result<LegalPassage[], never>>;

  /** Fetch a specific statute by reference. */
  getStatute(ref: StatuteRef): Promise<Result<LegalPassage[], never>>;

  /** Fetch a specific article. */
  getArticle(ref: ArticleRef): Promise<Result<LegalPassage, never>>;

  /** Search case decisions. */
  searchCases(query: string, opts?: { limit?: number; court?: string }): Promise<Result<CaseDecision[], never>>;
}

/**
 * Aggregate read-only access to all configured legal sources.
 */
export interface LegalSourceRegistry {
  list(): readonly LegalSourceAdapter[];
  get(id: string): LegalSourceAdapter | undefined;
}
