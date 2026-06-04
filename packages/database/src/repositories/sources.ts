/**
 * Legal sources repository.
 *
 * Read paths (list, search) and write paths (create source,
 * create document). Chunks and precedents are written by the
 * ingestion pipeline (legal-sources package) and read by the
 * retrieval layer (rag package).
 */

import { eq, and, desc, gte, lte, ilike, inArray, type SQL } from 'drizzle-orm';
import { ok, err, type Result } from '@hukukos/core';
import { ValidationError, NotFoundError } from '@hukukos/core';
import type { Database } from '../client';
import {
  legalSources,
  legalSourceDocuments,
  legalSourceChunks,
  legalPrecedents,
} from '../schema';

export interface ListLegalSourcesOptions {
  sourceType?: string;
  isActive?: boolean;
  limit?: number;
}

/** List legal sources, optionally filtered. */
export async function listLegalSources(
  db: Database,
  options: ListLegalSourcesOptions = {},
) {
  const whereClauses = [];
  if (options.sourceType) {
    whereClauses.push(eq(legalSources.sourceType, options.sourceType as never));
  }
  if (typeof options.isActive === 'string') {
    whereClauses.push(eq(legalSources.isActive, options.isActive));
  } else if (typeof options.isActive === 'boolean') {
    whereClauses.push(eq(legalSources.isActive, options.isActive ? 'true' : 'false'));
  }
  const q = db.select().from(legalSources);
  const filtered = whereClauses.length > 0 ? q.where(and(...whereClauses)) : q;
  const limit = options.limit ?? 200;
  return filtered.limit(limit);
}

export interface CreateLegalSourceInput {
  code: string;
  name: string;
  sourceType: string;
  authority?: string;
  canonicalUrl?: string;
  description?: string;
  isActive?: boolean;
  metadata?: Record<string, unknown>;
}

export type CreateLegalSourceResult = Result<{ id: string }, ValidationError | Error>;

/** Create a new legal source (catalog row). */
export async function createLegalSource(
  db: Database,
  input: CreateLegalSourceInput,
): Promise<CreateLegalSourceResult> {
  if (!input.code || !input.name) {
    return err(
      new ValidationError('code and name are required', {
        field: !input.code ? 'code' : 'name',
      }),
    );
  }
  try {
    const [row] = await db
      .insert(legalSources)
      .values({
        code: input.code,
        name: input.name,
        sourceType: input.sourceType as never,
        authority: input.authority ?? null,
        canonicalUrl: input.canonicalUrl ?? null,
        description: input.description ?? null,
        isActive: (input.isActive ?? true) ? 'true' : 'false',
        metadata: input.metadata ?? {},
      })
      .returning({ id: legalSources.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

export interface CreateLegalSourceDocumentInput {
  sourceId: string;
  sourceType: string;
  title: string;
  canonicalUrl?: string;
  officialIdentifier?: string;
  publishedAt?: Date;
  effectiveFrom?: Date;
  effectiveTo?: Date;
  checksum?: string;
  rawText?: string;
  normalizedText?: string;
  metadata?: Record<string, unknown>;
}

export type CreateLegalSourceDocumentResult = Result<{ id: string }, Error>;

/** Create a new source document (an ingested statute, decision, etc.). */
export async function createLegalSourceDocument(
  db: Database,
  input: CreateLegalSourceDocumentInput,
): Promise<CreateLegalSourceDocumentResult> {
  try {
    const [row] = await db
      .insert(legalSourceDocuments)
      .values({
        sourceId: input.sourceId,
        sourceType: input.sourceType,
        title: input.title,
        canonicalUrl: input.canonicalUrl ?? null,
        officialIdentifier: input.officialIdentifier ?? null,
        publishedAt: input.publishedAt ?? null,
        effectiveFrom: input.effectiveFrom ?? null,
        effectiveTo: input.effectiveTo ?? null,
        checksum: input.checksum ?? null,
        rawText: input.rawText ?? null,
        normalizedText: input.normalizedText ?? null,
        metadata: input.metadata ?? {},
      })
      .returning({ id: legalSourceDocuments.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Fetch a legal source by id. Returns null if not found. */
export async function getLegalSource(db: Database, id: string) {
  const [row] = await db.select().from(legalSources).where(eq(legalSources.id, id)).limit(1);
  return row ?? null;
}

/** Fetch a single source document by id. Returns null if not found. */
export async function getLegalSourceDocument(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(legalSourceDocuments)
    .where(eq(legalSourceDocuments.id, id))
    .limit(1);
  return row ?? null;
}

/** List the documents of a legal source, most recent first. */
export async function listSourceDocuments(db: Database, sourceId: string) {
  return db
    .select()
    .from(legalSourceDocuments)
    .where(eq(legalSourceDocuments.sourceId, sourceId))
    .orderBy(desc(legalSourceDocuments.publishedAt));
}

/** Fetch the chunks of a document, in order. */
export async function listSourceChunks(db: Database, documentId: string) {
  return db
    .select()
    .from(legalSourceChunks)
    .where(eq(legalSourceChunks.documentId, documentId))
    .orderBy(legalSourceChunks.chunkIndex);
}

/** Insert a chunk into a document. The chunk index is unique per document. */
export async function createSourceChunk(
  db: Database,
  input: {
    documentId: string;
    chunkIndex: number;
    chunkText: string;
    headingPath?: string[];
    articleNumber?: string;
    embedding?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<Result<{ id: string }, Error>> {
  try {
    const [row] = await db
      .insert(legalSourceChunks)
      .values({
        documentId: input.documentId,
        chunkIndex: input.chunkIndex,
        chunkText: input.chunkText,
        headingPath: input.headingPath ?? [],
        articleNumber: input.articleNumber ?? null,
        embedding: input.embedding ?? null,
        metadata: input.metadata ?? {},
      })
      .returning({ id: legalSourceChunks.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Create a precedent (case-law) row. */
export async function createPrecedent(
  db: Database,
  input: {
    court: string;
    decisionNumber: string;
    decisionDate: Date;
    caseNumber?: string;
    title: string;
    summary?: string;
    fullText?: string;
    canonicalUrl?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<Result<{ id: string }, NotFoundError | ValidationError | Error>> {
  if (!input.court || !input.decisionNumber) {
    return err(
      new ValidationError('court and decisionNumber are required', {
        field: !input.court ? 'court' : 'decisionNumber',
      }),
    );
  }
  try {
    const [row] = await db
      .insert(legalPrecedents)
      .values({
        court: input.court,
        decisionNumber: input.decisionNumber,
        decisionDate: input.decisionDate,
        caseNumber: input.caseNumber ?? null,
        title: input.title,
        summary: input.summary ?? null,
        fullText: input.fullText ?? null,
        canonicalUrl: input.canonicalUrl ?? null,
        metadata: input.metadata ?? {},
      })
      .returning({ id: legalPrecedents.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Internal DTO for the precedent table. */
export interface PrecedentRowInternal {
  id: string;
  court: string;
  decisionNumber: string;
  caseNumber: string | null;
  decisionDate: Date;
  title: string;
  summary: string | null;
  fullText: string | null;
  canonicalUrl: string | null;
  metadata: Record<string, unknown>;
}

/** Search precedents with optional filters. */
export async function searchPrecedents(
  db: Database,
  opts: { query?: string; court?: string; dateFrom?: Date; dateTo?: Date; limit?: number } = {},
): Promise<Result<PrecedentRowInternal[], Error>> {
  try {
    const where: SQL[] = [];
    if (opts.court) where.push(eq(legalPrecedents.court, opts.court));
    if (opts.dateFrom) where.push(gte(legalPrecedents.decisionDate, opts.dateFrom));
    if (opts.dateTo) where.push(lte(legalPrecedents.decisionDate, opts.dateTo));
    if (opts.query) where.push(ilike(legalPrecedents.title, `%${opts.query}%`));
    const limit = opts.limit ?? 50;
    const q = db.select().from(legalPrecedents);
    const filtered = where.length ? q.where(and(...where)) : q;
    return ok(await filtered.orderBy(desc(legalPrecedents.decisionDate)).limit(limit) as PrecedentRowInternal[]);
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Fetch multiple precedents by id. */
export async function getPrecedentsByIds(
  db: Database,
  ids: string[],
): Promise<Result<PrecedentRowInternal[], Error>> {
  try {
    if (ids.length === 0) return ok([]);
    const rows = await db.select().from(legalPrecedents).where(inArray(legalPrecedents.id, ids));
    return ok(rows as PrecedentRowInternal[]);
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}
