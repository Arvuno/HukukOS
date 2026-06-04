/**
 * ConnectorRegistry — a parallel registry for `LegalSourceConnector`s.
 *
 * This sits next to the existing `SourceRegistry` (which tracks the
 * read-side `LegalSourceAdapter`s used by the RAG retriever). The split
 * is deliberate: the connector layer handles *ingestion* (discover →
 * normalize → chunk), the adapter layer handles *retrieval*. Code that
 * needs one rarely needs the other, and keeping them separate means a
 * new connector type never has to touch the retriever.
 *
 * Operations:
 *   - register / unregister
 *   - list / get
 *   - filter by jurisdiction / connector type / document kind
 *   - ingest one or many discoveries from a named connector
 *
 * The registry is intentionally synchronous for `register`/`get`/`list`
 * so it composes with DI containers that build the graph at startup.
 */
import { ConflictError, NotFoundError, type HukukOSError } from '@hukukos/core';
import type { Result } from '@hukukos/core';
import type { LegalSourceConnector } from './connector.js';
import type {
  ConnectorType,
  SourceDocument,
  SourceDocumentDiscovery,
  SourceDocumentKind,
  SourceInfo,
} from './types.js';
import type { JurisdictionCode } from '@hukukos/legal-dsl';

export interface ConnectorRegistrySnapshot {
  readonly sourceId: string;
  readonly displayName: string;
  readonly jurisdiction: JurisdictionCode;
  readonly connectorType: ConnectorType;
  readonly documentKind: SourceDocumentKind;
  readonly requiresNetwork: boolean;
  readonly termsAcknowledged: boolean;
}

export class ConnectorRegistry {
  private readonly connectors = new Map<string, LegalSourceConnector>();

  register(connector: LegalSourceConnector): this {
    const info = connector.getSourceInfo();
    if (this.connectors.has(info.id)) {
      throw new ConflictError(`Legal source connector already registered: ${info.id}`, {
        sourceId: info.id,
      });
    }
    this.connectors.set(info.id, connector);
    return this;
  }

  unregister(sourceId: string): boolean {
    return this.connectors.delete(sourceId);
  }

  has(sourceId: string): boolean {
    return this.connectors.has(sourceId);
  }

  get(sourceId: string): LegalSourceConnector | undefined {
    return this.connectors.get(sourceId);
  }

  /** Get-or-throw — used at boundaries where the connector must exist. */
  require(sourceId: string): LegalSourceConnector {
    const c = this.connectors.get(sourceId);
    if (!c) throw new NotFoundError('LegalSourceConnector', sourceId);
    return c;
  }

  list(): readonly LegalSourceConnector[] {
    return Array.from(this.connectors.values());
  }

  /** Tabular snapshot for operator dashboards / CLI list commands. */
  snapshot(): readonly ConnectorRegistrySnapshot[] {
    return this.list().map((c) => {
      const info = c.getSourceInfo();
      return {
        sourceId: info.id,
        displayName: info.displayName,
        jurisdiction: info.jurisdiction,
        connectorType: info.connectorType,
        documentKind: info.documentKind,
        requiresNetwork: info.requiresNetwork,
        termsAcknowledged: info.termsNotice.acknowledged ?? false,
      };
    });
  }

  filter(predicate: (info: SourceInfo) => boolean): readonly LegalSourceConnector[] {
    return this.list().filter((c) => predicate(c.getSourceInfo()));
  }

  byJurisdiction(jurisdiction: JurisdictionCode): readonly LegalSourceConnector[] {
    return this.filter((i) => i.jurisdiction === jurisdiction);
  }

  byConnectorType(connectorType: ConnectorType): readonly LegalSourceConnector[] {
    return this.filter((i) => i.connectorType === connectorType);
  }

  byDocumentKind(kind: SourceDocumentKind): readonly LegalSourceConnector[] {
    return this.filter((i) => i.documentKind === kind);
  }

  /** Convenience: ingest a single discovery from a named connector. */
  async ingestOne(
    sourceId: string,
    discovery: SourceDocumentDiscovery,
  ): Promise<Result<SourceDocument, HukukOSError>> {
    return this.require(sourceId).ingest(discovery);
  }

  /**
   * Convenience: run discover() + ingest() and collect every successfully
   * ingested document. Failures are returned alongside successes so the
   * caller can decide how to handle partial syncs.
   */
  async syncAll(sourceId: string): Promise<{
    documents: readonly SourceDocument[];
    failures: readonly { externalId: string; error: HukukOSError }[];
  }> {
    const connector = this.require(sourceId);
    const discovered = await connector.discover();
    if (!discovered.ok) {
      return { documents: [], failures: [{ externalId: '*', error: discovered.error }] };
    }
    const documents: SourceDocument[] = [];
    const failures: { externalId: string; error: HukukOSError }[] = [];
    for (const d of discovered.value) {
      const r = await connector.ingest(d);
      if (r.ok) documents.push(r.value);
      else failures.push({ externalId: d.externalId, error: r.error });
    }
    return { documents, failures };
  }
}
