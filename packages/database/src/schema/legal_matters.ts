/**
 * Legal matter, event log, and structured fact/evidence tables.
 *
 * A `legal_matter` is the root aggregate: it has a tenant, an owner,
 * a workflow, a status, and a `structured_dsl_json` payload that
 * conforms to the `@hukukos/legal-dsl` `LegalMatter` shape. The
 * `legal_matter_events` table is an append-only journal of every
 * change. `legal_facts` and `legal_evidence` are first-class rows so
 * the agent engine and search can address them directly.
 */

import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { organizations } from './organizations';
import {
  jurisdictionEnum,
  legalDomainEnum,
  workflowTypeEnum,
  workflowStateEnum,
} from './enums';

/**
 * A legal matter — a single user-described case that HukukOS works on.
 *
 * `structured_dsl_json` carries the full `@hukukos/legal-dsl`
 * `LegalMatter` payload (validated by the legal-dsl package at the
 * application layer). It is duplicated as a JSONB column so retrieval
 * and search do not need to round-trip through a join.
 */
export const legalMatters = pgTable(
  'legal_matters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: varchar('title', { length: 200 }).notNull(),
    jurisdiction: jurisdictionEnum('jurisdiction').notNull().default('TR'),
    domain: legalDomainEnum('domain').notNull().default('other'),
    workflowType: workflowTypeEnum('workflow_type').notNull().default('unspecified'),
    status: workflowStateEnum('status').notNull().default('draft_intake'),
    /**
     * Full structured matter DSL. Validated by `@hukukos/legal-dsl`.
     * Type stays opaque at the DB layer; `$type<unknown>` keeps Drizzle
     * from doing any structural work.
     */
    structuredDslJson: jsonb('structured_dsl_json')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    /**
     * DSL schema version, copied out of `structured_dsl_json` for
     * indexed filtering during migrations.
     */
    dslSchemaVersion: varchar('dsl_schema_version', { length: 16 }).notNull().default('1.0'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /**
     * Tenant scope. NULL means the matter belongs to a single user
     * (no organization). Always present when the matter is shared.
     */
    organizationId: uuid('organization_id').references(() => organizations.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    createdByIdx: index('legal_matters_created_by_idx').on(t.createdBy),
    orgIdx: index('legal_matters_org_idx').on(t.organizationId),
    statusIdx: index('legal_matters_status_idx').on(t.status),
    domainIdx: index('legal_matters_domain_idx').on(t.domain),
    workflowIdx: index('legal_matters_workflow_idx').on(t.workflowType),
    createdAtIdx: index('legal_matters_created_at_idx').on(t.createdAt),
  }),
);

/**
 * Append-only journal of everything that happens to a matter. Use
 * `eventType` for filtering; `payload` is free-form structured data.
 */
export const legalMatterEvents = pgTable(
  'legal_matter_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => legalMatters.id, { onDelete: 'cascade' }),
    /** Stable event identifier, e.g. `created`, `dsl_updated`, `status_changed`. */
    eventType: varchar('event_type', { length: 64 }).notNull(),
    /** Free-form structured payload. Application defines the shape. */
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    /** User that triggered the event (or NULL for system). */
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    matterIdx: index('legal_matter_events_matter_idx').on(t.matterId),
    typeIdx: index('legal_matter_events_type_idx').on(t.eventType),
    occurredIdx: index('legal_matter_events_occurred_idx').on(t.occurredAt),
  }),
);

/**
 * Structured facts about a matter (chronological events, contract
 * terms, etc.). Promoted out of the JSON DSL so the search and
 * retrieval layer can index and query them directly.
 */
export const legalFacts = pgTable(
  'legal_facts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => legalMatters.id, { onDelete: 'cascade' }),
    /** Stable per-matter id from the DSL (`fct_…`). */
    dslId: varchar('dsl_id', { length: 64 }).notNull(),
    /** Short human-readable summary. */
    summary: text('summary').notNull(),
    /** Detailed narrative. */
    narrative: text('narrative'),
    /** Free-form structured data. */
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    /** Ordering within the matter. */
    position: integer('position').notNull().default(0),
    occurredAt: timestamp('occurred_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    matterDslUnique: uniqueIndex('legal_facts_matter_dsl_unique').on(t.matterId, t.dslId),
    matterIdx: index('legal_facts_matter_idx').on(t.matterId),
  }),
);

/**
 * Evidence items attached to a matter (documents, photos, recordings,
 * contracts, screenshots). `storageKey` references the object store;
 * `mimeType` and `checksum` are required to validate retrieval.
 *
 * The 2026-06-09 evidence-management extension added classification,
 * lifecycle, redaction, sensitivity, malware-scan, and soft-delete
 * columns. Defaults are non-breaking for legacy rows.
 */
export const legalEvidence = pgTable(
  'legal_evidence',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => legalMatters.id, { onDelete: 'cascade' }),
    dslId: varchar('dsl_id', { length: 64 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    /** Path/key in the object store. Never a public URL. */
    storageKey: text('storage_key'),
    mimeType: varchar('mime_type', { length: 200 }),
    /** SHA-256 of the file content, hex encoded. */
    checksum: varchar('checksum', { length: 64 }),
    /** Free-form structured data (chain-of-custody, source, etc.). */
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),

    // ---- Evidence-management extension (2026-06-09) ----
    /** Classification (e.g. 'contract', 'photo', 'receipt', 'other'). */
    evidenceType: varchar('evidence_type', { length: 64 }).notNull().default('other'),
    /** When the event captured by the evidence occurred in the real world. */
    occurredAt: timestamp('occurred_at', { withTimezone: true }),
    /** When HukukOS received the evidence. */
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
    /** Completeness signal: 'missing' | 'received' | 'weak' | 'strong'. */
    status: varchar('status', { length: 16 }).notNull().default('received'),
    /** PII / sharing state: 'none' | 'needs_review' | 'redacted' | 'safe_to_share'. */
    redactionState: varchar('redaction_state', { length: 32 }).notNull().default('none'),
    /** Reviewer notes for the redaction pipeline. */
    redactionNotes: text('redaction_notes'),
    /** Handling sensitivity: 'normal' | 'pii' | 'financial' | 'health'. */
    sensitivity: varchar('sensitivity', { length: 32 }).notNull().default('normal'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    /** User-supplied filename at upload time, if any. */
    originalFilename: text('original_filename'),
    /** Object store bucket (defaults to local-dev bucket). */
    storageBucket: text('storage_bucket').notNull().default('hukukos-evidence-local'),
    /** Malware scan result: 'pending' | 'clean' | 'infected' | 'error'. */
    malwareScanStatus: varchar('malware_scan_status', { length: 16 })
      .notNull()
      .default('pending'),
    malwareScanAt: timestamp('malware_scan_at', { withTimezone: true }),
    /** Soft-delete tombstone. NULL means live. */
    softDeletedAt: timestamp('soft_deleted_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    matterDslUnique: uniqueIndex('legal_evidence_matter_dsl_unique').on(t.matterId, t.dslId),
    matterIdx: index('legal_evidence_matter_idx').on(t.matterId),
    checksumIdx: index('legal_evidence_checksum_idx').on(t.checksum),
    matterStatusIdx: index('legal_evidence_matter_status_idx').on(t.matterId, t.status),
    matterTypeIdx: index('legal_evidence_matter_type_idx').on(t.matterId, t.evidenceType),
  }),
);

export type LegalMatter = typeof legalMatters.$inferSelect;
export type NewLegalMatter = typeof legalMatters.$inferInsert;
export type LegalMatterEvent = typeof legalMatterEvents.$inferSelect;
export type NewLegalMatterEvent = typeof legalMatterEvents.$inferInsert;
export type LegalFact = typeof legalFacts.$inferSelect;
export type NewLegalFact = typeof legalFacts.$inferInsert;
export type LegalEvidence = typeof legalEvidence.$inferSelect;
export type NewLegalEvidence = typeof legalEvidence.$inferInsert;
