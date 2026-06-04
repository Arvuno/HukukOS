/**
 * StaticPdfConnector — same discipline as StaticHtmlConnector but expects
 * PDF bodies. Real PDF text extraction is the operator's responsibility:
 * either supply a `pdfExtract` function or pre-extract text into the
 * fixture's `body` field.
 */
import { err, ok, type Result } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';
import { BaseConnector, ConnectorError, type BaseConnectorOptions } from '../connector.js';
import { normalizePdf } from '../normalize/pdf.js';
import type {
  DiscoverOptions,
  FetchOptions,
  SourceDocumentDiscovery,
  SourceFetchResult,
  SourceInfo,
  SourceNormalizeResult,
} from '../types.js';
import type { HttpFetcher, StaticHtmlEntry } from './static-html.connector.js';

export interface StaticPdfConnectorOptions extends BaseConnectorOptions {
  readonly info: SourceInfo;
  readonly entries: readonly StaticHtmlEntry[];
  readonly httpFetch?: HttpFetcher;
  /** Optional pre-extracted text indexed by externalId. */
  readonly preExtractedText?: Readonly<Record<string, string>>;
  /** Pluggable extractor for real PDF bytes → text. */
  readonly pdfExtract?: (bytes: ArrayBuffer | string) => Promise<string>;
}

export class StaticPdfConnector extends BaseConnector {
  private readonly info: SourceInfo;
  private readonly entries: readonly StaticHtmlEntry[];
  private readonly httpFetch: HttpFetcher;
  private readonly preExtractedText: Readonly<Record<string, string>>;
  private readonly pdfExtract: ((bytes: ArrayBuffer | string) => Promise<string>) | undefined;

  constructor(opts: StaticPdfConnectorOptions) {
    super(opts);
    this.info = opts.info;
    this.entries = opts.entries;
    this.preExtractedText = opts.preExtractedText ?? {};
    this.pdfExtract = opts.pdfExtract;
    this.httpFetch =
      opts.httpFetch ?? ((url, init) => (globalThis.fetch as unknown as HttpFetcher)(url, init));
  }

  getSourceInfo(): SourceInfo {
    return this.info;
  }

  async discover(
    opts?: DiscoverOptions,
  ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>> {
    const limit = opts?.limit ?? this.entries.length;
    return ok(
      this.entries.slice(0, limit).map((e) => ({
        externalId: e.externalId,
        title: e.title,
        url: e.url,
        ...(e.publishedAt !== undefined ? { publishedAt: e.publishedAt } : {}),
      })),
    );
  }

  async fetch(
    discovery: SourceDocumentDiscovery,
    opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>> {
    const pre = this.preExtractedText[discovery.externalId];
    if (pre !== undefined) {
      return ok({
        ok: true,
        fetchedAt: new Date(this.clock()).toISOString(),
        rawBody: pre,
        contentType: 'application/pdf',
        bytes: pre.length,
        cacheHit: false,
      });
    }
    if (!discovery.url) {
      return err(
        new ConnectorError('NO_URL', `Static PDF fetch requires url or preExtractedText for ${discovery.externalId}`),
      );
    }
    const result = await this.cachedFetch(
      discovery,
      async () => {
        await this.rateLimiter.acquire();
        try {
          const res = await this.httpFetch(discovery.url ?? '', {
            headers: { 'User-Agent': this.info.robotsPolicy.userAgent, Accept: 'application/pdf' },
          });
          const raw = await res.text();
          const text = this.pdfExtract ? await this.pdfExtract(raw) : raw;
          return {
            ok: res.status >= 200 && res.status < 300,
            fetchedAt: new Date(this.clock()).toISOString(),
            rawBody: text,
            contentType: 'application/pdf',
            bytes: text.length,
            httpStatus: res.status,
            cacheHit: false,
          };
        } catch (caught) {
          return {
            ok: false,
            fetchedAt: new Date(this.clock()).toISOString(),
            error: {
              code: 'PDF_FETCH_FAILED',
              message: caught instanceof Error ? caught.message : String(caught),
            },
          };
        }
      },
      opts,
    );
    return ok(result);
  }

  override async normalize(
    _discovery: SourceDocumentDiscovery,
    fetched: SourceFetchResult,
  ): Promise<Result<SourceNormalizeResult, HukukOSError>> {
    // Always go through the PDF normaliser regardless of declared content-type.
    return ok(normalizePdf({ preExtractedText: fetched.rawBody ?? '' }));
  }
}
