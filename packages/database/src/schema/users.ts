/**
 * Identity, authentication, credentials, and audit tables.
 *
 * These tables cover user-facing actions. Every action that mutates
 * data in any other table is expected to write a row to `audit_logs`
 * in the same transaction (or near it). The audit table is append-only.
 */

import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  boolean,
  jsonb,
  index,
  uniqueIndex,
  inet,
} from 'drizzle-orm/pg-core';
import { userRoleEnum, providerEnum } from './enums';

/** Application users. */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 320 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    fullName: varchar('full_name', { length: 200 }),
    role: userRoleEnum('role').notNull().default('user'),
    isActive: boolean('is_active').notNull().default(true),
    /** Free-form metadata (locale, timezone, preferences). Never PII secrets. */
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    emailUnique: uniqueIndex('users_email_unique').on(t.email),
    roleIdx: index('users_role_idx').on(t.role),
  }),
);

/**
 * Persisted refresh tokens. Access tokens are stateless (JWT);
 * refresh tokens are checked against this table on every refresh and
 * can be revoked individually.
 */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** SHA-256 of the refresh token. The raw token is never stored. */
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tokenHashUnique: uniqueIndex('refresh_tokens_token_hash_unique').on(t.tokenHash),
    userIdx: index('refresh_tokens_user_idx').on(t.userId),
    expiresIdx: index('refresh_tokens_expires_idx').on(t.expiresAt),
  }),
);

/**
 * MCP-issued access tokens. Same shape as refresh tokens but scoped
 * to the MCP server; clients present these on every MCP call.
 */
export const mcpTokens = pgTable(
  'mcp_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** SHA-256 of the token. Raw value is never stored. */
    tokenHash: text('token_hash').notNull(),
    /** Human-readable label, e.g. "Claude Desktop (work laptop)". */
    label: varchar('label', { length: 200 }),
    /** Restrict which MCP tools this token may invoke. Empty array = no access. */
    allowedTools: jsonb('allowed_tools').$type<string[]>().notNull().default([]),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    tokenHashUnique: uniqueIndex('mcp_tokens_token_hash_unique').on(t.tokenHash),
    userIdx: index('mcp_tokens_user_idx').on(t.userId),
  }),
);

/**
 * Provider credentials (Anthropic, OpenAI, mevzuat.gov.tr, …).
 *
 * SECURITY: The `secret_ciphertext` column MUST contain an encrypted
 * value (AES-256-GCM at rest). Plain-text secrets are forbidden —
 * the application layer encrypts before write and decrypts on read.
 * In dev/CI environments a `placeholder` flag distinguishes synthetic
 * placeholders from real secrets so leaks to logs can be detected.
 */
export const providerCredentials = pgTable(
  'provider_credentials',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Optional organization scope. NULL = personal (single-user) credential. */
    organizationId: uuid('organization_id'),
    provider: providerEnum('provider').notNull(),
    /** Opaque label to distinguish multiple accounts of the same provider. */
    label: varchar('label', { length: 200 }),
    /** Identifier for the credential at the provider (e.g. API key id). */
    externalAccountId: varchar('external_account_id', { length: 200 }),
    /** Encrypted secret. AES-256-GCM ciphertext, base64 encoded. */
    secretCiphertext: text('secret_ciphertext').notNull(),
    /** Nonce/IV used for encryption, base64 encoded. */
    secretNonce: text('secret_nonce').notNull(),
    /** Auth tag, base64 encoded. */
    secretAuthTag: text('secret_auth_tag').notNull(),
    /** True for placeholder credentials stored only so dev/CI works. */
    isPlaceholder: boolean('is_placeholder').notNull().default(false),
    /** Free-form configuration (e.g. base URL override). Never the secret. */
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => ({
    providerIdx: index('provider_credentials_provider_idx').on(t.provider),
    orgIdx: index('provider_credentials_org_idx').on(t.organizationId),
    /** One active (non-revoked) credential per (provider, organization, label). */
    activeUnique: uniqueIndex('provider_credentials_active_unique')
      .on(t.provider, t.organizationId, t.label)
      .where(sql`${t.revokedAt} IS NULL`),
  }),
);

/**
 * Append-only audit log. Every user-visible action is recorded here.
 * Mutations and deletes are not allowed at the application layer.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** When the action occurred. Recorded at write time, not selectable. */
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    /** Acting user. NULL for system actions. */
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Acting organization. NULL for system/personal actions. */
    actorOrganizationId: uuid('actor_organization_id'),
    /** Action identifier, e.g. `legal_matter.create`, `document.finalize`. */
    action: varchar('action', { length: 128 }).notNull(),
    /** Resource kind, e.g. `legal_matter`, `generated_document`. */
    resourceKind: varchar('resource_kind', { length: 64 }),
    /** Resource id, opaque string (uuid or branded id). */
    resourceId: varchar('resource_id', { length: 64 }),
    /** Free-form structured details. NEVER contains secrets or raw PII. */
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    /** IP of the originating request, if any. */
    ipAddress: inet('ip_address'),
    /** User agent of the originating request, if any. */
    userAgent: text('user_agent'),
    /** Correlation/request id propagated from the HTTP/MCP boundary. */
    requestId: varchar('request_id', { length: 64 }),
  },
  (t) => ({
    actorIdx: index('audit_logs_actor_idx').on(t.actorUserId),
    orgIdx: index('audit_logs_org_idx').on(t.actorOrganizationId),
    actionIdx: index('audit_logs_action_idx').on(t.action),
    resourceIdx: index('audit_logs_resource_idx').on(t.resourceKind, t.resourceId),
    occurredIdx: index('audit_logs_occurred_idx').on(t.occurredAt),
  }),
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;
export type McpToken = typeof mcpTokens.$inferSelect;
export type NewMcpToken = typeof mcpTokens.$inferInsert;
export type ProviderCredential = typeof providerCredentials.$inferSelect;
export type NewProviderCredential = typeof providerCredentials.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
