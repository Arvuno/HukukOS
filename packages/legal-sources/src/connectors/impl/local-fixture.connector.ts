/**
 * LocalFixtureConnector — serves a bundle of in-memory fixture documents.
 *
 * Used for tests, developer-mode runs, and as a guaranteed offline
 * fallback. Never performs any I/O. The fixture catalogue is provided to
 * the constructor so test suites can register their own.
 */
import { ok, type Result } from '@hukukos/core';
import type { HukukOSError } from '@hukukos/core';
import { BaseConnector, type BaseConnectorOptions } from '../connector.js';
import type {
  ChunkingStrategy,
  DiscoverOptions,
  FetchOptions,
  SourceDocument,
  SourceDocumentChunk,
  SourceDocumentDiscovery,
  SourceFetchResult,
  SourceInfo,
} from '../types.js';
import { ALL_FIXTURES, type FixtureDocument } from '../fixtures/index.js';

export interface LocalFixtureConnectorOptions extends BaseConnectorOptions {
  readonly info: SourceInfo;
  readonly fixtures?: readonly FixtureDocument[];
  readonly chunkingStrategy?: ChunkingStrategy;
}

export class LocalFixtureConnector extends BaseConnector {
  private readonly info: SourceInfo;
  private readonly fixtures: readonly FixtureDocument[];
  private readonly chunkingStrategy: ChunkingStrategy | undefined;

  constructor(opts: LocalFixtureConnectorOptions) {
    super(opts);
    this.info = opts.info;
    this.fixtures = opts.fixtures ?? ALL_FIXTURES;
    this.chunkingStrategy = opts.chunkingStrategy;
  }

  getSourceInfo(): SourceInfo {
    return this.info;
  }

  async discover(
    opts?: DiscoverOptions,
  ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>> {
    const limit = opts?.limit ?? this.fixtures.length;
    const out: SourceDocumentDiscovery[] = this.fixtures.slice(0, limit).map((f) => ({
      externalId: f.externalId,
      title: f.title,
      ...(f.url !== undefined ? { url: f.url } : {}),
      ...(f.publishedAt !== undefined ? { publishedAt: f.publishedAt } : {}),
      ...(f.metadata !== undefined ? { metadata: f.metadata } : {}),
    }));
    return ok(out);
  }

  async fetch(
    discovery: SourceDocumentDiscovery,
    _opts?: FetchOptions,
  ): Promise<Result<SourceFetchResult, HukukOSError>> {
    const fixture = this.fixtures.find((f) => f.externalId === discovery.externalId);
    const fetchedAt = new Date(this.clock()).toISOString();
    if (!fixture) {
      return ok({
        ok: false,
        fetchedAt,
        error: { code: 'FIXTURE_NOT_FOUND', message: `No fixture for ${discovery.externalId}` },
      });
    }
    return ok({
      ok: true,
      fetchedAt,
      rawBody: fixture.body,
      contentType: 'text/markdown',
      bytes: fixture.body.length,
      httpStatus: 200,
      cacheHit: false,
    });
  }

  override chunk(
    document: Pick<SourceDocument, 'documentId' | 'normalizedText' | 'metadata'>,
    strategy?: ChunkingStrategy,
  ): readonly SourceDocumentChunk[] {
    return super.chunk(document, strategy ?? this.chunkingStrategy);
  }
}
