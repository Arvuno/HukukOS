/**
 * Legal source connector — public types.
 *
 * These types are the contract that every concrete connector must honour.
 * They are intentionally framework-agnostic: nothing in here imports from
 * the RAG package, the database package, or any infrastructure. This is
 * what lets new connectors be added without touching the RAG core.
 *
 * Design goals:
 *  - All fields immutable (`readonly`). Connector outputs are values, not
 *    objects that downstream code mutates in place.
 *  - All side effects (network, disk) live behind explicit lifecycle methods
 *    on `LegalSourceConnector`. The types themselves are pure data.
 *  - Every fetch carries enough metadata to reproduce / verify the call
 *    (`fetchedAt`, `httpStatus`, `cacheHit`, optional `etag`).
 *  - Every document carries a `checksum` so update detection is a pure
 *    string comparison, not an opaque "did this change?" call.
 */
import type { JurisdictionCode, LanguageCode } from '@hukukos/legal-dsl';

/**
 * The supported connector implementations. New connector kinds must be added
 * here and to the discriminated union of concrete implementations; the
 * registry layer never branches on this string.
 */
export type ConnectorType =
  | 'static_html'
  | 'static_pdf'
  | 'sitemap'
  | 'manual_upload'
  | 'api_json'
  | 'official_search_page_placeholder'
  | 'local_fixture';

/**
 * The kind of legal document a connector emits. This is a coarse category
 * used for routing and display; finer metadata (article number, court,
 * decision number) lives on `SourceDocumentMetadata`.
 */
export type SourceDocumentKind =
  | 'constitution'
  | 'statute'
  | 'regulation'
  | 'court_decision'
  | 'guideline'
  | 'official_gazette_issue'
  | 'consumer_guidance'
  | 'unknown';

/**
 * Public notice describing the terms-of-service requirements an operator
 * must respect to legally run this connector. **No connector may bypass
 * its declared terms.** Operators are responsible for compliance.
 */
export interface SourceTermsNotice {
  /** Canonical URL where the source publishes its Terms of Use. */
  readonly termsUrl?: string;
  /**
   * Human-readable notice shown in CLI output, dashboards, and docs.
   * Must be visible whenever this connector is configured.
   */
  readonly notice: string;
  /**
   * Whether the operator has explicitly acknowledged the terms. Defaults
   * to `false` — connectors that require acknowledgement must refuse to
   * fetch until this is set to `true` in their config.
   */
  readonly acknowledged?: boolean;
}

/**
 * Robots-policy expectations a connector publishes. The connector itself
 * is responsible for actually honouring these at fetch time — declaring
 * `respectsRobotsTxt: true` and then ignoring robots.txt is a bug.
 */
export interface SourceRobotsPolicy {
  /** Where the source's robots.txt lives, if applicable. */
  readonly robotsUrl?: string;
  /** Whether the connector will consult and respect robots.txt at runtime. */
  readonly respectsRobotsTxt: boolean;
  /** User-Agent header to send. Must identify HukukOS + a contact route. */
  readonly userAgent: string;
}

/**
 * Rate-limiting policy. Connectors that perform real HTTP MUST throttle.
 * Aggressive scraping is forbidden — use the most conservative numbers
 * the source publishes; if none are published, prefer conservative defaults.
 */
export interface SourceRateLimitPolicy {
  /** Hard ceiling for requests per minute. */
  readonly requestsPerMinute: number;
  /** Hard ceiling for requests per hour. Many official sources cap per hour. */
  readonly requestsPerHour: number;
  /** Minimum delay between two consecutive requests, in milliseconds. */
  readonly minDelayMs: number;
  /** Whether the connector backs off (exponentially) on HTTP 429. */
  readonly backoffOn429: boolean;
}

/**
 * Static information about a source. Returned from `getSourceInfo()`.
 * Treated as read-only: the registry caches it and uses it for display,
 * routing, and operator-facing compliance dashboards.
 */
export interface SourceInfo {
  readonly id: string;
  readonly displayName: string;
  readonly description: string;
  readonly jurisdiction: JurisdictionCode;
  readonly language: LanguageCode;
  /** Stable URL the source publishes — for citations and operator review. */
  readonly officialUrl: string;
  /** The body that publishes / authorises this source. */
  readonly authority: string;
  readonly connectorType: ConnectorType;
  readonly documentKind: SourceDocumentKind;
  readonly requiresNetwork: boolean;
  readonly termsNotice: SourceTermsNotice;
  readonly robotsPolicy: SourceRobotsPolicy;
  readonly rateLimitPolicy: SourceRateLimitPolicy;
}

/**
 * Per-source sync bookkeeping. Persisted between sync runs so the connector
 * can perform incremental fetches and detect updates by checksum diff.
 *
 * This shape is the contract; storage is up to the caller (database,
 * filesystem, etc.). The connector treats it as an opaque pair (read-in,
 * write-out).
 */
export interface SourceSyncState {
  readonly sourceId: string;
  /** ISO 8601 timestamp of the most recent sync attempt. */
  readonly lastSyncedAt?: string;
  /** ISO 8601 timestamp of the last sync that produced at least one document. */
  readonly lastSuccessfulFetchAt?: string;
  /** Diagnostic message from the most recent failure, if any. */
  readonly lastError?: string;
  /**
   * Map of `documentId -> checksum` from the most recent successful sync.
   * Used by `hasDocumentChanged()` and incremental ingestion.
   */
  readonly documentChecksums: Readonly<Record<string, string>>;
  /** ETag / Last-Modified header captured for conditional GETs. */
  readonly httpCacheToken?: string;
}

export const EMPTY_SYNC_STATE = (sourceId: string): SourceSyncState => ({
  sourceId,
  documentChecksums: {},
});

/**
 * Lightweight pointer emitted by `discover()`. Holds just enough to fetch
 * the document but no body yet. Connectors should keep this cheap so the
 * registry can list "what's available" without paying full network cost.
 */
export interface SourceDocumentDiscovery {
  /** Source-native identifier (URL, decision number, item slug, etc.). */
  readonly externalId: string;
  readonly title: string;
  readonly url?: string;
  /** ISO 8601 publication date if the source advertises one. */
  readonly publishedAt?: string;
  /** Optional structural hint propagated into the final document metadata. */
  readonly kind?: SourceDocumentKind;
  /** Free-form metadata the connector picked up at discovery time. */
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Result of a single `fetch()` call. The connector returns this even on
 * failure (with `ok: false`); the caller then decides whether to retry,
 * skip the document, or surface an error.
 */
export interface SourceFetchResult {
  readonly ok: boolean;
  readonly fetchedAt: string;
  readonly rawBody?: string;
  readonly contentType?: string;
  readonly bytes?: number;
  readonly httpStatus?: number;
  readonly cacheHit?: boolean;
  readonly etag?: string;
  readonly lastModified?: string;
  readonly error?: { readonly code: string; readonly message: string };
}

/**
 * Result of `normalize()` — converts the raw body into clean plain text
 * plus any structural metadata the normaliser was able to recover.
 */
export interface SourceNormalizeResult {
  readonly normalizedText: string;
  readonly extractedMetadata: SourceDocumentMetadata;
  readonly warnings: readonly string[];
}

/**
 * Open-ended metadata bag. Fields are intentionally optional so connectors
 * for different document kinds (statutes vs decisions vs gazette issues)
 * can fill in only what applies.
 */
export interface SourceDocumentMetadata {
  readonly contentType?: string;
  readonly bytes?: number;
  readonly authority?: string;
  /** For statutes / regulations: the law number ("6098", "6098 sayılı"). */
  readonly statuteNumber?: string;
  /** For articles: the article number ("27", "27/A"). */
  readonly articleNumber?: string;
  /** For court decisions: the formal decision number ("2020/123 E."). */
  readonly decisionNumber?: string;
  readonly court?: string;
  readonly chamber?: string;
  /** ISO 8601 date the decision was rendered. */
  readonly decisionDate?: string;
  readonly officialGazetteIssue?: string;
  readonly officialGazetteDate?: string;
  readonly subjectTags?: readonly string[];
  /** Free-form extras connectors may attach without breaking the contract. */
  readonly extras?: Readonly<Record<string, unknown>>;
}

/**
 * The chunking strategy applied to the normalised document body. The
 * registry never decides the strategy; the connector picks the most
 * faithful one for its source kind and may be overridden by the caller.
 */
export type ChunkingStrategy = 'heading-aware' | 'article-aware' | 'paragraph';

/**
 * A single retrievable slice of a `SourceDocument`. Chunks are what the
 * RAG layer eventually embeds; the connector layer guarantees that every
 * chunk is traceable back to its document via `chunkId`.
 */
export interface SourceDocumentChunk {
  readonly chunkId: string;
  readonly documentId: string;
  readonly index: number;
  /** Heading the chunk falls under, when one was recovered. */
  readonly heading?: string;
  readonly text: string;
  /** Coarse token estimate (chars / 4). For budgeting only — not exact. */
  readonly tokensEstimate: number;
  readonly strategy: ChunkingStrategy;
}

/**
 * The final shape emitted by a connector after the full ingestion pipeline
 * (`discover → fetch → normalize → checksum → metadata → chunk → validate`).
 *
 * This is what downstream packages (RAG, database) persist and consume.
 * The connector layer never speaks in terms of embeddings or vector ids —
 * those concerns live in `@hukukos/rag`.
 */
export interface SourceDocument {
  readonly sourceId: string;
  readonly documentId: string;
  readonly externalId: string;
  readonly kind: SourceDocumentKind;
  readonly title: string;
  readonly language: LanguageCode;
  readonly url?: string;
  readonly publishedAt?: string;
  readonly retrievedAt: string;
  /** SHA-256 of the normalised text. Stable across re-runs. */
  readonly checksum: string;
  readonly rawBody: string;
  readonly normalizedText: string;
  readonly metadata: SourceDocumentMetadata;
  readonly chunks: readonly SourceDocumentChunk[];
}

/**
 * Options accepted by `discover()`. Connectors may ignore fields they do
 * not implement; the contract is "honour what you can, document what you
 * can't". `limit` is a soft cap — connectors should not exceed it but may
 * return fewer.
 */
export interface DiscoverOptions {
  readonly limit?: number;
  readonly since?: string;
  readonly syncState?: SourceSyncState;
}

/**
 * Options accepted by `fetch()`. `forceRefresh` bypasses the cache;
 * `syncState` lets the connector send a conditional GET (If-None-Match).
 */
export interface FetchOptions {
  readonly syncState?: SourceSyncState;
  readonly forceRefresh?: boolean;
}

/**
 * Result of `validateDocument()`. A document is `valid` iff it has no
 * issues of severity `error`. Warnings are advisory.
 */
export interface DocumentValidationIssue {
  readonly severity: 'error' | 'warning';
  readonly code: string;
  readonly message: string;
}

export interface DocumentValidationResult {
  readonly valid: boolean;
  readonly issues: readonly DocumentValidationIssue[];
}
