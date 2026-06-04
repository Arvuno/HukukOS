/**
 * Multi-tenant organization tables.
 *
 * HukukOS is multi-tenant from day one. Every domain row that has a
 * tenant scope (legal_matters, generated_documents, legal_sources,
 * audit_logs, …) carries an `organization_id` and a tenant filter is
 * required on every query. Personal (non-organization) usage is
 * supported by allowing `organization_id` to be NULL on matters, but
 * an organization is required to share a matter with another user.
 */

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
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { orgRoleEnum } from './enums';

/** A tenant. Either a law firm, a solo-practitioner workspace, or a team. */
export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** URL-safe unique handle, e.g. `ac-hukuk`. */
    slug: varchar('slug', { length: 64 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description'),
    /** Free-form metadata (logo URL, billing info, locale). */
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    slugUnique: uniqueIndex('organizations_slug_unique').on(t.slug),
  }),
);

/** Membership of a user in an organization, with a role. */
export const organizationMembers = pgTable(
  'organization_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: orgRoleEnum('role').notNull().default('member'),
    /** Optional lawyer bar number. Required when `role = lawyer` in business rules. */
    barNumber: varchar('bar_number', { length: 64 }),
    invitedAt: timestamp('invited_at', { withTimezone: true }).notNull().defaultNow(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    removedAt: timestamp('removed_at', { withTimezone: true }),
  },
  (t) => ({
    orgUserUnique: uniqueIndex('organization_members_org_user_unique').on(
      t.organizationId,
      t.userId,
    ),
    userIdx: index('organization_members_user_idx').on(t.userId),
    orgRoleIdx: index('organization_members_org_role_idx').on(t.organizationId, t.role),
  }),
);

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type NewOrganizationMember = typeof organizationMembers.$inferInsert;
