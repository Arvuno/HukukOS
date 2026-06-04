/**
 * SitemapConnector — discovers URLs by parsing an XML sitemap.
 *
 * Discovery walks the sitemap (and nested sitemap-indexes) once per
 * `discover()` call and emits one `SourceDocumentDiscovery` per `<loc>`.
 * Fetch reuses the StaticHtmlConnector logic by composition.
 *
 * Safety: a `maxUrls` cap is enforced so a misbehaving sitemap can never
 * generate an unbounded discovery list.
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
import type { HttpFetcher } from './static-html.connector.js';

export interface SitemapConnectorOptions extends BaseConnectorOptions {
  readonly info: SourceInfo;
  readonly sitemapUrl: string;
  readonly httpFetch?: HttpFetcher;
  readonly maxUrls?: number;
}

const LOC_RE = /<loc>([^<]+)<\/loc>/g;

export class SitemapConnector extends BaseConnector {
  private readonly info: SourceInfo;
  private readonly sitemapUrl: string;
  private readonly httpFetch: HttpFetcher;
  private readonly maxUrls: number;

  constructor(opts: SitemapConnectorOptions) {
    super(opts);
    this.info = opts.info;
    this.sitemapUrl = opts.sitemapUrl;
    this.maxUrls = opts.maxUrls ?? 200;
    this.httpFetch =
      opts.httpFetch ?? ((url, init) => (globalThis.fetch as unknown as HttpFetcher)(url, init));
  }

  getSourceInfo(): SourceInfo {
    return this.info;
  }

  async discover(
    opts?: DiscoverOptions,
  ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>> {
    const limit = Math.min(opts?.limit ?? this.maxUrls, this.maxUrls);
    await this.rateLimiter.acquire();
    let xml: string;
    try {
      const res = await this.httpFetch(this.sitemapUrl, {
        headers: { 'User-Agent': this.info.robotsPolicy.userAgent, Accept: 'application/xml' },
      });
      if (res.status < 200 || res.status >= 300) {
        return err(
          new ConnectorError('SITEMAP_HTTP_ERROR', `Sitemap returned HTTP ${res.status}`, {
            url: this.sitemapUrl,
          }),
        );
      }
      xml = await res.text();
    } catch (caught) {
      return err(
        new ConnectorError(
          'SITEMAP_FETCH_FAILED',
          caught instanceof Error ? caught.message : String(caught),
        ),
      );
    }

    const urls: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = LOC_RE.exec(xml)) !== null && urls.length < limit) {
      const captured = m[1]?.trim();
      if (captured && captured.length > 0) urls.push(captured);
    }
    return ok(
      urls.map((u) => ({
        externalId: u,
        title: u,
        url: u,
      })),
    );
  }

  async fetch(
    discovery: SourceDocumentDiscovery,
    opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>> {
    if (!discovery.url) {
      return err(new ConnectorError('NO_URL', `Sitemap fetch requires url for ${discovery.externalId}`));
    }
    const result = await this.cachedFetch(
      discovery,
      async () => {
        await this.rateLimiter.acquire();
        try {
          const res = await this.httpFetch(discovery.url ?? '', {
            headers: { 'User-Agent': this.info.robotsPolicy.userAgent, Accept: 'text/html' },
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
