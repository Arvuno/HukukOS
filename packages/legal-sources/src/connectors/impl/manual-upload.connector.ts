/**
 * ManualUploadConnector — ingests documents an operator hands in via a
 * trusted channel (file upload, CLI command). Discovery is purely an
 * in-memory queue; fetch returns the body that was pushed earlier.
 *
 * Use this for cases where a lawyer/operator wants to bring in a PDF,
 * a transcript, or a circular that no automated source publishes yet.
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

export interface ManualUpload {
  readonly externalId: string;
  readonly title: string;
  readonly body: string;
  readonly contentType: 'text/plain' | 'text/html' | 'text/markdown' | 'application/pdf';
  readonly publishedAt?: string;
  readonly url?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface ManualUploadConnectorOptions extends BaseConnectorOptions {
  readonly info: SourceInfo;
}

export class ManualUploadConnector extends BaseConnector {
  private readonly info: SourceInfo;
  private readonly uploads = new Map<string, ManualUpload>();

  constructor(opts: ManualUploadConnectorOptions) {
    super(opts);
    this.info = opts.info;
  }

  getSourceInfo(): SourceInfo {
    return this.info;
  }

  /** Push an upload into the connector's queue. */
  add(upload: ManualUpload): this {
    this.uploads.set(upload.externalId, upload);
    return this;
  }

  remove(externalId: string): boolean {
    return this.uploads.delete(externalId);
  }

  async discover(
    opts?: DiscoverOptions,
  ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>> {
    const limit = opts?.limit ?? this.uploads.size;
    const out: SourceDocumentDiscovery[] = [];
    for (const u of this.uploads.values()) {
      if (out.length >= limit) break;
      out.push({
        externalId: u.externalId,
        title: u.title,
        ...(u.url !== undefined ? { url: u.url } : {}),
        ...(u.publishedAt !== undefined ? { publishedAt: u.publishedAt } : {}),
        ...(u.metadata !== undefined ? { metadata: u.metadata } : {}),
      });
    }
    return ok(out);
  }

  async fetch(
    discovery: SourceDocumentDiscovery,
    _opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>> {
    const u = this.uploads.get(discovery.externalId);
    if (!u) {
      return err(new ConnectorError('UPLOAD_NOT_FOUND', `No upload for ${discovery.externalId}`));
    }
    return ok({
      ok: true,
      fetchedAt: new Date(this.clock()).toISOString(),
      rawBody: u.body,
      contentType: u.contentType,
      bytes: u.body.length,
      cacheHit: false,
    });
  }
}
