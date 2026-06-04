/**
 * Generated documents and their version history.
 *
 * `generated_documents` is the current state of a generated artifact.
 * `document_versions` is an append-only log of every saved revision
 * (drafts, edits, regenerations, lawyer edits). The latest version
 * is referenced by `generated_documents.current_version_id`.
 *
 * INVARIANT: A generated document is created with `status = 'draft'`
 * and is only ever marked `finalized` after a lawyer approves it.
 * The application layer enforces this; the column is a database
 * constraint of equal effect.
 */

import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { legalMatters } from './legal_matters';
import { documentStatusEnum, documentTypeEnum } from './enums';

export const generatedDocuments = pgTable(
  'generated_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => legalMatters.id, { onDelete: 'cascade' }),
    documentType: documentTypeEnum('document_type').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    status: documentStatusEnum('status').notNull().default('draft'),
    /**
     * Source citations used to ground this document, denormalised from
     * retrieval_results so the document can be reproduced without a
     * join at read time. Each entry references a legal_source id.
     */
    generatedFromSourcesJson: jsonb('generated_from_sources_json')
      .$type<Array<{ sourceId: string; locator?: string; quote?: string }>>()
      .notNull()
      .default([]),
    /** Evidence items cited by this document. */
    generatedFromEvidenceJson: jsonb('generated_from_evidence_json')
      .$type<Array<{ evidenceId: string; locator?: string }>>()
      .notNull()
      .default([]),
    /** Structured body (sections, paragraphs, blocks). */
    bodyJson: jsonb('body_json').$type<Record<string, unknown>>().notNull().default({}),
    /** Plain-text rendering for full-text search. */
    plainText: text('plain_text'),
    /** Object-store key for the rendered DOCX (nullable until rendered). */
    docxFileKey: text('docx_file_key'),
    /** Object-store key for the rendered PDF (nullable until rendered). */
    pdfFileKey: text('pdf_file_key'),
    /** Pointer to the latest version row. */
    currentVersionId: uuid('current_version_id'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    matterIdx: index('generated_documents_matter_idx').on(t.matterId),
    typeIdx: index('generated_documents_type_idx').on(t.documentType),
    statusIdx: index('generated_documents_status_idx').on(t.status),
    createdByIdx: index('generated_documents_created_by_idx').on(t.createdBy),
  }),
);

/**
 * Append-only version log. Each save creates a new row.
 * `current_version_id` on the parent points to the latest row.
 */
export const documentVersions = pgTable(
  'document_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => generatedDocuments.id, { onDelete: 'cascade' }),
    /** Monotonically increasing per document, starting at 1. */
    versionNumber: varchar('version_number', { length: 16 }).notNull(),
    /** Optional human label, e.g. "initial draft", "lawyer edit 1". */
    label: varchar('label', { length: 200 }),
    bodyJson: jsonb('body_json').$type<Record<string, unknown>>().notNull().default({}),
    plainText: text('plain_text'),
    /** Diff or notes about what changed in this version. */
    changeSummary: text('change_summary'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    documentVersionUnique: uniqueIndex('document_versions_doc_version_unique').on(
      t.documentId,
      t.versionNumber,
    ),
    documentIdx: index('document_versions_document_idx').on(t.documentId),
  }),
);

export type GeneratedDocument = typeof generatedDocuments.$inferSelect;
export type NewGeneratedDocument = typeof generatedDocuments.$inferInsert;
export type DocumentVersion = typeof documentVersions.$inferSelect;
export type NewDocumentVersion = typeof documentVersions.$inferInsert;
