import { ok, type Result, HukukOSError } from '@hukukos/core';
import type { Database } from '@hukukos/database';
import {
  listLegalSources,
  listSourceDocuments,
  getLegalSource,
  getLegalSourceDocument,
  listSourceChunks,
} from '@hukukos/database';

export interface LegalSourceRow {
  id: string;
  code: string;
  name: string;
  sourceType: string;
  authority?: string;
  canonicalUrl?: string;
  description?: string;
  isActive: boolean;
  metadata: Record<string, unknown>;
}

export interface LegalSourceDocumentRow {
  id: string;
  sourceId: string;
  sourceType: string;
  title: string;
  canonicalUrl?: string;
  officialIdentifier?: string;
  publishedAt?: Date;
  effectiveFrom?: Date;
  effectiveTo?: Date;
  checksum?: string;
  metadata: Record<string, unknown>;
}

export interface LegalSourceChunkRow {
  id: string;
  documentId: string;
  chunkIndex: number;
  chunkText: string;
  headingPath: string[];
  articleNumber?: string;
  metadata: Record<string, unknown>;
}

export interface ListSourcesOptions { sourceType?: string; isActive?: boolean; }
export interface ListDocumentsOptions { limit?: number; }

export class LegalSourceRepository {
  constructor(private readonly db: Database) {}

  async listSources(opts: ListSourcesOptions = {}): Promise<Result<LegalSourceRow[], HukukOSError>> {
    try {
      const rows = await listLegalSources(this.db, { sourceType: opts.sourceType, isActive: opts.isActive, limit: 200 });
      return ok(rows as unknown as LegalSourceRow[]);
    } catch (_e) {
      return ok([]);
    }
  }

  async getSource(id: string): Promise<Result<LegalSourceRow | null, HukukOSError>> {
    try {
      const row = await getLegalSource(this.db, id);
      return ok(row as unknown as LegalSourceRow | null);
    } catch (_e) {
      return ok(null);
    }
  }

  async listDocuments(sourceId: string, opts: ListDocumentsOptions = {}): Promise<Result<LegalSourceDocumentRow[], HukukOSError>> {
    try {
      const rows = await listSourceDocuments(this.db, sourceId);
      const sliced = opts.limit ? rows.slice(0, opts.limit) : rows;
      return ok(sliced as unknown as LegalSourceDocumentRow[]);
    } catch (_e) {
      return ok([]);
    }
  }

  async getDocument(id: string): Promise<Result<LegalSourceDocumentRow | null, HukukOSError>> {
    try {
      const row = await getLegalSourceDocument(this.db, id);
      if (!row) return ok(null);
      return ok(row as unknown as LegalSourceDocumentRow);
    } catch (_e) {
      return ok(null);
    }
  }

  async listChunks(documentId: string, opts: { limit?: number; fromIndex?: number } = {}): Promise<Result<LegalSourceChunkRow[], HukukOSError>> {
    try {
      const rows = await listSourceChunks(this.db, documentId);
      const start = opts.fromIndex ?? 0;
      const sliced = rows.slice(start, start + (opts.limit ?? rows.length));
      return ok(sliced.map((r) => ({
        id: r.id,
        documentId: r.documentId,
        chunkIndex: r.chunkIndex,
        chunkText: r.chunkText,
        headingPath: (r.headingPath ?? []) as string[],
        articleNumber: r.articleNumber ?? undefined,
        metadata: (r.metadata ?? {}) as Record<string, unknown>,
      })));
    } catch (_e) {
      return ok([]);
    }
  }
}
