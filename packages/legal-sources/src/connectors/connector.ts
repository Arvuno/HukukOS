/**
 * LegalSourceConnector — the contract every legal source connector must
 * implement, plus the `BaseConnector` abstract class that supplies sane
 * defaults for the steps most connectors share.
 *
 * The lifecycle is:
 *   getSourceInfo() → discover() → fetch() → normalize() →
 *     computeChecksum() → extractMetadata() → chunk() → validateDocument()
 *
 * A connector implementation MUST override `getSourceInfo`, `discover`,
 * and `fetch`. Everything else has a workable default on `BaseConnector`
 * that connectors override only when they want source-specific behaviour
 * (e.g. an article-aware chunker for a statute, a stricter validator for
 * court decisions).
 *
 * The base class also wires up the rate limiter, cache, and ingest
 * helper so connector authors do not have to re-implement them.
 */
import { err, ok, type Result } from '@hukukos/core';
import { HukukOSError } from '@hukukos/core';
import { chunkText } from './chunk/index.js';
import { computeSha256 } from './checksum.js';
import { normalizeHtml } from './normalize/html.js';
import { normalizePdf } from './normalize/pdf.js';
import { RateLimiter } from './rate-limit.js';
import { InMemorySourceCache, cacheKey, type SourceCache } from './cache.js';
import { validateDocument } from './validate.js';
import type {
  ChunkingStrategy,
  DiscoverOptions,
  DocumentValidationResult,
  FetchOptions,
  SourceDocument,
  SourceDocumentChunk,
  SourceDocumentDiscovery,
  SourceDocumentMetadata,
  SourceFetchResult,
  SourceInfo,
  SourceNormalizeResult,
  SourceRateLimitPolicy,
} from './types.js';

/**
 * Error code raised when a connector is asked to fetch from a source
 * whose terms have not been acknowledged. Surfaced as a `ConnectorError`.
 */
export class ConnectorError extends HukukOSError {
  public readonly code: string;
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message, 502, details);
    this.code = code;
  }
}

/**
 * Options shared by all connectors. Concrete subclasses extend this with
 * their own configuration shape.
 */
export interface BaseConnectorOptions {
  readonly cache?: SourceCache;
  /** Override the clock — primarily for deterministic tests. */
  readonly clock?: () => number;
}

/** The single ingestion-pipeline interface. */
export interface LegalSourceConnector {
  getSourceInfo(): SourceInfo;
  discover(opts?: DiscoverOptions): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>>;
  fetch(
    discovery: SourceDocumentDiscovery,
    opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>>;
  normalize(
    discovery: SourceDocumentDiscovery,
    fetched: SourceFetchResult,
  ): Promise<Result<SourceNormalizeResult, HukukOSError>>;
  computeChecksum(normalizedText: string): string;
  extractMetadata(
    discovery: SourceDocumentDiscovery,
    fetched: SourceFetchResult,
    normalized: SourceNormalizeResult,
  ): SourceDocumentMetadata;
  chunk(
    document: Pick<SourceDocument, 'documentId' | 'normalizedText' | 'metadata'>,
    strategy?: ChunkingStrategy,
  ): readonly SourceDocumentChunk[];
  validateDocument(doc: SourceDocument): DocumentValidationResult;
  /** Run the full pipeline for one discovery. */
  ingest(
    discovery: SourceDocumentDiscovery,
    opts?: FetchOptions,
  ): Promise<Result<SourceDocument, HukukOSError>>;
}

/**
 * Convenience base class. Concrete connectors typically inherit from this
 * rather than implementing every method by hand.
 */
export abstract class BaseConnector implements LegalSourceConnector {
  protected readonly cache: SourceCache;
  protected readonly rateLimiter: RateLimiter;
  protected readonly clock: () => number;

  constructor(options: BaseConnectorOptions = {}) {
    this.cache = options.cache ?? new InMemorySourceCache();
    this.clock = options.clock ?? Date.now;
    // The rate-limiter consults `getSourceInfo()` lazily so subclasses can
    // assign instance fields before super-constructed code reads them.
    this.rateLimiter = new RateLimiter(
      // Defer the policy lookup until first acquire(): subclasses may not have
      // assigned their `info` field yet at base-constructor time.
      new Proxy({} as Record<string, unknown>, {
        get: (_t, prop: string) =>
          (this.getSourceInfo().rateLimitPolicy as unknown as Record<string, unknown>)[prop],
      }) as unknown as SourceRateLimitPolicy,
      this.clock,
    );
  }

  abstract getSourceInfo(): SourceInfo;
  abstract discover(
    opts?: DiscoverOptions,
  ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>>;
  abstract fetch(
    discovery: SourceDocumentDiscovery,
    opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>>;

  async normalize(
    _discovery: SourceDocumentDiscovery,
    fetched: SourceFetchResult,
  ): Promise<Result<SourceNormalizeResult, HukukOSError>> {
    const contentType = (fetched.contentType ?? '').toLowerCase();
    const body = fetched.rawBody ?? '';
    if (contentType.includes('html')) return ok(normalizeHtml(body));
    if (contentType.includes('pdf')) return ok(normalizePdf({ preExtractedText: body }));
    // Plain text by default.
    return ok({
      normalizedText: body.trim(),
      extractedMetadata: { contentType: fetched.contentType ?? 'text/plain' },
      warnings: [],
    });
  }

  computeChecksum(normalizedText: string): string {
    return computeSha256(normalizedText);
  }

  extractMetadata(
    discovery: SourceDocumentDiscovery,
    fetched: SourceFetchResult,
    normalized: SourceNormalizeResult,
  ): SourceDocumentMetadata {
    const info = this.getSourceInfo();
    return {
      authority: info.authority,
      contentType: fetched.contentType,
      bytes: fetched.bytes ?? fetched.rawBody?.length,
      ...normalized.extractedMetadata,
      extras: {
        ...(normalized.extractedMetadata.extras ?? {}),
        ...(discovery.metadata ?? {}),
      },
    };
  }

  chunk(
    document: Pick<SourceDocument, 'documentId' | 'normalizedText' | 'metadata'>,
    strategy?: ChunkingStrategy,
  ): readonly SourceDocumentChunk[] {
    const chosen = strategy ?? this.defaultChunkingStrategy(document);
    return chunkText(document.documentId, document.normalizedText, chosen);
  }

  /**
   * Subclasses override this to pick the most faithful chunking strategy
   * for their source kind. Default: heading-aware.
   */
  protected defaultChunkingStrategy(
    _document: Pick<SourceDocument, 'documentId' | 'normalizedText' | 'metadata'>,
  ): ChunkingStrategy {
    const kind = this.getSourceInfo().documentKind;
    if (kind === 'statute' || kind === 'constitution' || kind === 'regulation') {
      return 'article-aware';
    }
    if (kind === 'court_decision') return 'article-aware';
    return 'heading-aware';
  }

  validateDocument(doc: SourceDocument): DocumentValidationResult {
    return validateDocument(doc);
  }

  /**
   * Run discover→fetch→normalize→checksum→metadata→chunk→validate for
   * a single discovery. The convenience method most callers actually use.
   */
  async ingest(
    discovery: SourceDocumentDiscovery,
    opts?: FetchOptions,
  ): Promise<Result<SourceDocument, HukukOSError>> {
    const info = this.getSourceInfo();

    if (info.termsNotice.acknowledged === false) {
      return err(
        new ConnectorError(
          'TERMS_NOT_ACKNOWLEDGED',
          `Source "${info.id}" requires terms acknowledgement before fetch. See ${info.termsNotice.termsUrl ?? 'the source terms page'}.`,
          { sourceId: info.id },
        ),
      );
    }

    const fetched = await this.fetch(discovery, opts);
    if (!fetched.ok) return fetched;

    const normalized = await this.normalize(discovery, fetched.value);
    if (!normalized.ok) return normalized;

    const checksum = this.computeChecksum(normalized.value.normalizedText);
    const metadata = this.extractMetadata(discovery, fetched.value, normalized.value);
    const documentId = `${info.id}:${discovery.externalId}`;

    const baseDoc: Omit<SourceDocument, 'chunks'> = {
      sourceId: info.id,
      documentId,
      externalId: discovery.externalId,
      kind: discovery.kind ?? info.documentKind,
      title: discovery.title,
      language: info.language,
      ...(discovery.url !== undefined ? { url: discovery.url } : {}),
      ...(discovery.publishedAt !== undefined ? { publishedAt: discovery.publishedAt } : {}),
      retrievedAt: fetched.value.fetchedAt,
      checksum,
      rawBody: fetched.value.rawBody ?? '',
      normalizedText: normalized.value.normalizedText,
      metadata,
    };

    const chunks = this.chunk({
      documentId: baseDoc.documentId,
      normalizedText: baseDoc.normalizedText,
      metadata: baseDoc.metadata,
    });

    const doc: SourceDocument = { ...baseDoc, chunks };
    const validation = this.validateDocument(doc);
    if (!validation.valid) {
      const reason = validation.issues
        .filter((i) => i.severity === 'error')
        .map((i) => `${i.code}: ${i.message}`)
        .join('; ');
      return err(
        new ConnectorError('DOCUMENT_INVALID', `Validation failed for ${documentId}: ${reason}`, {
          sourceId: info.id,
          documentId,
          issues: validation.issues,
        }),
      );
    }
    return ok(doc);
  }

  /** Cache helper for subclasses. */
  protected async cachedFetch(
    discovery: SourceDocumentDiscovery,
    miss: () => Promise<SourceFetchResult>,
    opts?: FetchOptions,
  ): Promise<SourceFetchResult> {
    const key = cacheKey(this.getSourceInfo().id, discovery.externalId);
    if (!opts?.forceRefresh) {
      const hit = await this.cache.get(key);
      if (hit) return { ...hit, cacheHit: true };
    }
    const fresh = await miss();
    await this.cache.set(key, fresh);
    return fresh;
  }
}
