/**
 * ApiJsonConnector — calls a JSON API for both discovery and fetch.
 *
 * Two functions are injected:
 *   - `discoverApi(opts)` → list of `SourceDocumentDiscovery`
 *   - `fetchApi(discovery)` → `{ body, contentType }`
 *
 * Keeping the API shape pluggable is deliberate. Different providers
 * publish wildly different envelopes; the connector only insists that the
 * provider be wrapped into the two functions above.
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

export interface ApiJsonDiscoverFn {
  (opts: DiscoverOptions | undefined, rateLimiter: { acquire(): Promise<number> }): Promise<
    readonly SourceDocumentDiscovery[]
  >;
}

export interface ApiJsonFetchFn {
  (
    discovery: SourceDocumentDiscovery,
    rateLimiter: { acquire(): Promise<number> },
  ): Promise<{ body: string; contentType?: string; httpStatus?: number }>;
}

export interface ApiJsonConnectorOptions extends BaseConnectorOptions {
  readonly info: SourceInfo;
  readonly discoverApi: ApiJsonDiscoverFn;
  readonly fetchApi: ApiJsonFetchFn;
}

export class ApiJsonConnector extends BaseConnector {
  private readonly info: SourceInfo;
  private readonly discoverApi: ApiJsonDiscoverFn;
  private readonly fetchApi: ApiJsonFetchFn;

  constructor(opts: ApiJsonConnectorOptions) {
    super(opts);
    this.info = opts.info;
    this.discoverApi = opts.discoverApi;
    this.fetchApi = opts.fetchApi;
  }

  getSourceInfo(): SourceInfo {
    return this.info;
  }

  async discover(
    opts?: DiscoverOptions,
  ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>> {
    try {
      const out = await this.discoverApi(opts, this.rateLimiter);
      return ok(out);
    } catch (caught) {
      return err(
        new ConnectorError(
          'API_DISCOVER_FAILED',
          caught instanceof Error ? caught.message : String(caught),
        ),
      );
    }
  }

  async fetch(
    discovery: SourceDocumentDiscovery,
    opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>> {
    const result = await this.cachedFetch(
      discovery,
      async () => {
        try {
          const res = await this.fetchApi(discovery, this.rateLimiter);
          return {
            ok: true,
            fetchedAt: new Date(this.clock()).toISOString(),
            rawBody: res.body,
            contentType: res.contentType ?? 'application/json',
            bytes: res.body.length,
            ...(res.httpStatus !== undefined ? { httpStatus: res.httpStatus } : {}),
            cacheHit: false,
          };
        } catch (caught) {
          return {
            ok: false,
            fetchedAt: new Date(this.clock()).toISOString(),
            error: {
              code: 'API_FETCH_FAILED',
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
