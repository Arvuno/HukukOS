/**
 * StaticHtmlConnector — fetches a fixed catalogue of static HTML pages.
 *
 * Discovery is driven by a hard-coded list of (externalId, url) pairs in
 * the config — no crawling. This is the safest connector type for official
 * pages whose contents change infrequently (constitutions, framework laws).
 *
 * Fetch performs a real HTTPS GET via `fetch()` but goes through the
 * rate-limiter and cache. Connectors using this class must declare a
 * conservative `SourceRateLimitPolicy`. The fetcher is injected so tests
 * can supply a deterministic stub.
 */
import { err, ok, type Result } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';
import { BaseConnector, ConnectorError, type BaseConnectorOptions } from '../connector.js';
import type {
  DiscoverOptions,
  FetchOptions,
  SourceDocumentDiscovery,
  SourceFetchResult,
  SourceInfo,
} from '../types.js';

export interface HttpFetcher {
  (url: string, init: { headers: Record<string, string> }): Promise<{
    status: number;
    headers: { get(name: string): string | null };
    text(): Promise<string>;
  }>;
}

export interface StaticHtmlEntry {
  readonly externalId: string;
  readonly title: string;
  readonly url: string;
  readonly publishedAt?: string;
}

export interface StaticHtmlConnectorOptions extends BaseConnectorOptions {
  readonly info: SourceInfo;
  readonly entries: readonly StaticHtmlEntry[];
  /** Override `globalThis.fetch` — required when running in tests. */
  readonly httpFetch?: HttpFetcher;
}

export class StaticHtmlConnector extends BaseConnector {
  private readonly info: SourceInfo;
  private readonly entries: readonly StaticHtmlEntry[];
  private readonly httpFetch: HttpFetcher;

  constructor(opts: StaticHtmlConnectorOptions) {
    super(opts);
    this.info = opts.info;
    this.entries = opts.entries;
    this.httpFetch =
      opts.httpFetch ??
      ((url, init) =>
        (globalThis.fetch as unknown as HttpFetcher)(url, init));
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
    if (!discovery.url) {
      return err(
        new ConnectorError('NO_URL', `Static HTML fetch requires a url for ${discovery.externalId}`),
      );
    }
    const robots = this.info.robotsPolicy;
    const result = await this.cachedFetch(
      discovery,
      async () => {
        await this.rateLimiter.acquire();
        try {
          const res = await this.httpFetch(discovery.url ?? '', {
            headers: { 'User-Agent': robots.userAgent, Accept: 'text/html, text/plain;q=0.9' },
          });
          const body = await res.text();
          return {
            ok: res.status >= 200 && res.status < 300,
            fetchedAt: new Date(this.clock()).toISOString(),
            rawBody: body,
            contentType: res.headers.get('content-type') ?? 'text/html',
            bytes: body.length,
            httpStatus: res.status,
            cacheHit: false,
            ...(res.headers.get('etag') !== null ? { etag: res.headers.get('etag') as string } : {}),
            ...(res.headers.get('last-modified') !== null
              ? { lastModified: res.headers.get('last-modified') as string }
              : {}),
          };
        } catch (caught) {
          return {
            ok: false,
            fetchedAt: new Date(this.clock()).toISOString(),
            error: {
              code: 'HTTP_FETCH_FAILED',
              message: caught instanceof Error ? caught.message : String(caught),
            },
          };
        }
      },
      opts,
    );
    return ok(result);
  }
}
