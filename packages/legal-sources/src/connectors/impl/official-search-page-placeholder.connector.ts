/**
 * OfficialSearchPagePlaceholderConnector
 *
 * For sources whose only public interface is a JavaScript-driven search
 * page (Yargıtay carousel, UYAP intranet, etc.). HukukOS does not ship
 * a scraper for these — it would be fragile, terms-violating, or both.
 *
 * This connector therefore refuses to fetch by default. It exists so the
 * registry can surface the source in dashboards ("not yet supported,
 * here is the official link"), and so an operator who DOES have a
 * licensing arrangement can subclass it to plug in real logic.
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

export interface OfficialSearchPagePlaceholderOptions extends BaseConnectorOptions {
  readonly info: SourceInfo;
}

export class OfficialSearchPagePlaceholderConnector extends BaseConnector {
  private readonly info: SourceInfo;
  constructor(opts: OfficialSearchPagePlaceholderOptions) {
    super(opts);
    this.info = opts.info;
  }

  getSourceInfo(): SourceInfo {
    return this.info;
  }

  async discover(
    _opts?: DiscoverOptions,
  ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>> {
    // No safe discovery surface — caller is told there is nothing to ingest.
    return ok([]);
  }

  async fetch(
    discovery: SourceDocumentDiscovery,
    _opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>> {
    return err(
      new ConnectorError(
        'OFFICIAL_SEARCH_PAGE_UNSUPPORTED',
        `Source "${this.info.id}" exposes only an interactive search page. Automated fetch is intentionally disabled. Visit ${this.info.officialUrl} or supply a manual upload connector for ${discovery.externalId}.`,
        { sourceId: this.info.id, officialUrl: this.info.officialUrl },
      ),
    );
  }
}
