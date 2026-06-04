/**
 * Legal source tables: catalog, documents, chunks, and precedents.
 *
 * `legal_sources` is the catalog of upstream sources (mevzuat.gov.tr,
 * Yargıtay, Danıştay, AYM, …). `legal_source_documents` are the
 * actual ingested documents. `legal_source_chunks` are vector-indexed
 * passages.
 *
 * Vectors: `embedding` is a nullable column. When pgvector is enabled
 * the column will be `vector(1536)`; until then it is plain `text`
 * holding a JSON-encoded array of numbers. The shape is the same
 * either way so application code does not change.
 *
 * SECURITY: External identifier columns (canonical_url, official_identifier)
 * are useful for citation; the application must not treat them as
 * trusted (URLs can be re-pointed, identifiers can be spoofed).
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
  integer,
} from 'drizzle-orm/pg-core';
import { sourceTypeEnum } from './enums';

/**
 * Catalog of legal sources. One row per upstream (e.g. one per
 * `mevzuat.gov.tr` regulation, or one per Yargıtay chamber).
 */
export const legalSources = pgTable(
  'legal_sources',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Short stable code, e.g. `tr-mevzuat-tuketici-kanunu`. Unique. */
    code: varchar('code', { length: 128 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    sourceType: sourceTypeEnum('source_type').notNull(),
    /** Issuing authority (TBMM, Yargıtay, …). */
    authority: varchar('authority', { length: 200 }),
    /** Top-level URL. May change over time; canonical lookups use this. */
    canonicalUrl: text('canonical_url'),
    /** Description / scope note. */
    description: text('description'),
    /**
     * Whether this source is currently trusted for citation. The agent
     * engine refuses citations to sources with `isActive = false`.
     */
    isActive: varchar('is_active', { length: 8 }).notNull().default('true'),
    /** Free-form structured metadata. */
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    codeUnique: uniqueIndex('legal_sources_code_unique').on(t.code),
    typeIdx: index('legal_sources_type_idx').on(t.sourceType),
  }),
);

/**
 * An ingested document from a source. One source can produce many
 * documents (e.g. one per consolidated regulation version).
 */
export const legalSourceDocuments = pgTable(
  'legal_source_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => legalSources.id, { onDelete: 'cascade' }),
    /** Type of document, e.g. 'statute', 'regulation', 'decision'. */
    sourceType: varchar('source_type', { length: 64 }).notNull(),
    title: varchar('title', { length: 400 }).notNull(),
    canonicalUrl: text('canonical_url'),
    /** Stable official identifier, e.g. RG sayı + karar no. */
    officialIdentifier: varchar('official_identifier', { length: 200 }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    /** The date the document took effect. */
    effectiveFrom: timestamp('effective_from', { withTimezone: true }),
    /** The date the document ceased to be effective, if applicable. */
    effectiveTo: timestamp('effective_to', { withTimezone: true }),
    /** SHA-256 of the canonical content, hex encoded. */
    checksum: varchar('checksum', { length: 64 }),
    rawText: text('raw_text'),
    normalizedText: text('normalized_text'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    sourceIdx: index('legal_source_documents_source_idx').on(t.sourceId),
    officialIdIdx: index('legal_source_documents_official_id_idx').on(t.officialIdentifier),
    checksumIdx: index('legal_source_documents_checksum_idx').on(t.checksum),
    publishedIdx: index('legal_source_documents_published_idx').on(t.publishedAt),
  }),
);

/**
 * A chunk of a source document. Chunking is the agent engine's
 * responsibility; this table stores the results.
 *
 * `embedding` is nullable; when pgvector is enabled the column type
 * is `vector(N)`. Until then it is `text` containing a JSON array of
 * floats. The application reads/writes it the same way.
 */
export const legalSourceChunks = pgTable(
  'legal_source_chunks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => legalSourceDocuments.id, { onDelete: 'cascade' }),
    /** Zero-based ordering within the document. */
    chunkIndex: integer('chunk_index').notNull(),
    chunkText: text('chunk_text').notNull(),
    /** Path of headings leading to this chunk, e.g. `["Bölüm 2", "Madde 5"]`. */
    headingPath: jsonb('heading_path').$type<string[]>().notNull().default([]),
    /** Article number if this chunk is an article, otherwise NULL. */
    articleNumber: varchar('article_number', { length: 32 }),
    /**
     * Vector embedding. When pgvector is enabled this becomes
     * `vector(1536)`. Until then it is `text` containing a JSON array
     * of numbers. Stored as text to keep migrations unblocked when
     * pgvector is not installed in the target environment.
     */
    embedding: text('embedding'),
    /** Free-form structured metadata (token count, language, etc.). */
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    docIdxUnique: uniqueIndex('legal_source_chunks_doc_idx_unique').on(
      t.documentId,
      t.chunkIndex,
    ),
    docIdx: index('legal_source_chunks_doc_idx').on(t.documentId),
    articleIdx: index('legal_source_chunks_article_idx').on(t.articleNumber),
  }),
);

/**
 * Precedents — case-law decisions cited by HukukOS. Distinct from
 * `legal_source_documents` because precedents are typically referenced
 * by court + decision number + date, not by canonical URL.
 */
export const legalPrecedents = pgTable(
  'legal_precedents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Court that issued the decision, e.g. "Yargıtay 9. HD". */
    court: varchar('court', { length: 200 }).notNull(),
    /** Decision number. */
    decisionNumber: varchar('decision_number', { length: 64 }).notNull(),
    /** Decision date. */
    decisionDate: timestamp('decision_date', { withTimezone: true }).notNull(),
    /** Case number / esas no. */
    caseNumber: varchar('case_number', { length: 64 }),
    title: varchar('title', { length: 400 }).notNull(),
    summary: text('summary'),
    /** Full text or extract. */
    fullText: text('full_text'),
    /** Stable URL at the official publisher. */
    canonicalUrl: text('canonical_url'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    courtDecisionUnique: uniqueIndex('legal_precedents_court_decision_unique').on(
      t.court,
      t.decisionNumber,
    ),
    decisionDateIdx: index('legal_precedents_decision_date_idx').on(t.decisionDate),
  }),
);

export type LegalSource = typeof legalSources.$inferSelect;
export type NewLegalSource = typeof legalSources.$inferInsert;
export type LegalSourceDocument = typeof legalSourceDocuments.$inferSelect;
export type NewLegalSourceDocument = typeof legalSourceDocuments.$inferInsert;
export type LegalSourceChunk = typeof legalSourceChunks.$inferSelect;
export type NewLegalSourceChunk = typeof legalSourceChunks.$inferInsert;
export type LegalPrecedent = typeof legalPrecedents.$inferSelect;
export type NewLegalPrecedent = typeof legalPrecedents.$inferInsert;
