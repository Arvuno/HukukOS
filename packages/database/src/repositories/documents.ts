/**
 * Generated-document repository.
 *
 * Every generated artifact starts as a `draft` and is never auto-
 * finalized. `current_version_id` is set after the first version
 * row is inserted.
 */

import { eq, desc } from 'drizzle-orm';
import { ok, err, type Result } from '@hukukos/core';
import { NotFoundError, ValidationError } from '@hukukos/core';
import type { Database } from '../client';
import {
  generatedDocuments,
  documentVersions,
} from '../schema';

export interface CreateGeneratedDocumentInput {
  matterId: string;
  documentType: string;
  title: string;
  status?: 'draft' | 'under_review' | 'finalized' | 'archived' | 'failed';
  generatedFromSourcesJson?: Array<{
    sourceId: string;
    locator?: string;
    quote?: string;
  }>;
  generatedFromEvidenceJson?: Array<{ evidenceId: string; locator?: string }>;
  bodyJson?: Record<string, unknown>;
  plainText?: string | null;
  createdBy: string;
}

export type CreateGeneratedDocumentResult = Result<
  { id: string },
  ValidationError | Error
>;

/**
 * Insert a new generated document. The first version row is also
 * created and `current_version_id` is wired up. Always returns a
 * draft document unless the caller explicitly sets status to
 * something else.
 */
export async function createGeneratedDocument(
  db: Database,
  input: CreateGeneratedDocumentInput,
): Promise<CreateGeneratedDocumentResult> {
  if (!input.title) {
    return err(new ValidationError('title is required', { field: 'title' }));
  }
  if (!input.matterId) {
    return err(new ValidationError('matterId is required', { field: 'matterId' }));
  }
  if (!input.createdBy) {
    return err(new ValidationError('createdBy is required', { field: 'createdBy' }));
  }
  try {
    return await db.transaction(async (tx) => {
      const [doc] = await tx
        .insert(generatedDocuments)
        .values({
          matterId: input.matterId,
          documentType: input.documentType as never,
          title: input.title,
          status: (input.status ?? 'draft') as never,
          generatedFromSourcesJson: input.generatedFromSourcesJson ?? [],
          generatedFromEvidenceJson: input.generatedFromEvidenceJson ?? [],
          bodyJson: input.bodyJson ?? {},
          plainText: input.plainText ?? null,
          createdBy: input.createdBy,
        })
        .returning({ id: generatedDocuments.id });
      if (!doc) {
        return err(new Error('document insert returned no row')) as Result<
          { id: string },
          ValidationError | Error
        >;
      }
      const [version] = await tx
        .insert(documentVersions)
        .values({
          documentId: doc.id,
          versionNumber: '1',
          label: 'initial draft',
          bodyJson: input.bodyJson ?? {},
          plainText: input.plainText ?? null,
          changeSummary: 'Created via createGeneratedDocument',
          createdBy: input.createdBy,
        })
        .returning({ id: documentVersions.id });
      if (!version) {
        return err(new Error('version insert returned no row')) as Result<
          { id: string },
          ValidationError | Error
        >;
      }
      await tx
        .update(generatedDocuments)
        .set({ currentVersionId: version.id, updatedAt: new Date() })
        .where(eq(generatedDocuments.id, doc.id));
      return ok({ id: doc.id });
    });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Fetch the current state of a generated document, including version pointer. */
export async function getGeneratedDocument(db: Database, documentId: string) {
  const [row] = await db
    .select()
    .from(generatedDocuments)
    .where(eq(generatedDocuments.id, documentId))
    .limit(1);
  return row ?? null;
}

/** List the documents attached to a matter, most recent first. */
export async function listMatterDocuments(db: Database, matterId: string) {
  return db
    .select()
    .from(generatedDocuments)
    .where(eq(generatedDocuments.matterId, matterId))
    .orderBy(desc(generatedDocuments.updatedAt));
}

/** List the version history of a document, most recent first. */
export async function listDocumentVersions(db: Database, documentId: string) {
  return db
    .select()
    .from(documentVersions)
    .where(eq(documentVersions.documentId, documentId))
    .orderBy(desc(documentVersions.createdAt));
}

/**
 * Add a new version to a document. Re-computes `current_version_id`.
 * The version number is the next integer as a string.
 */
export async function appendDocumentVersion(
  db: Database,
  input: {
    documentId: string;
    label?: string;
    bodyJson: Record<string, unknown>;
    plainText?: string | null;
    changeSummary?: string;
    createdBy: string;
  },
): Promise<Result<{ id: string; versionNumber: string }, NotFoundError | Error>> {
  try {
    return await db.transaction(async (tx) => {
      const [doc] = await tx
        .select({ id: generatedDocuments.id })
        .from(generatedDocuments)
        .where(eq(generatedDocuments.id, input.documentId))
        .limit(1);
      if (!doc) {
        return err(new NotFoundError('GeneratedDocument', input.documentId));
      }
      const existing = await tx
        .select({ versionNumber: documentVersions.versionNumber })
        .from(documentVersions)
        .where(eq(documentVersions.documentId, input.documentId));
      const nextNum =
        existing
          .map((r) => Number.parseInt(r.versionNumber, 10))
          .filter((n) => Number.isFinite(n))
          .reduce((max, n) => (n > max ? n : max), 0) + 1;
      const [v] = await tx
        .insert(documentVersions)
        .values({
          documentId: input.documentId,
          versionNumber: String(nextNum),
          label: input.label ?? null,
          bodyJson: input.bodyJson,
          plainText: input.plainText ?? null,
          changeSummary: input.changeSummary ?? null,
          createdBy: input.createdBy,
        })
        .returning({ id: documentVersions.id, versionNumber: documentVersions.versionNumber });
      if (!v) {
        return err(new Error('version insert returned no row'));
      }
      await tx
        .update(generatedDocuments)
        .set({ currentVersionId: v.id, updatedAt: new Date() })
        .where(eq(generatedDocuments.id, input.documentId));
      return ok({ id: v.id, versionNumber: v.versionNumber });
    });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}
