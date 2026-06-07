/**
 * Junction table: precedents explicitly attached to a matter.
 *
 * A lawyer can pin a precedent (typically a Yargıtay decision
 * surfaced by retrieval) to a matter with an optional note. The
 * composite primary key prevents the same precedent from being
 * attached twice to the same matter.
 */

import {
  pgTable,
  text,
  timestamp,
  uuid,
  primaryKey,
  index,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { legalMatters } from './legal_matters';

export const matterPrecedents = pgTable(
  'matter_precedents',
  {
    matterId: uuid('matter_id').notNull().references(() => legalMatters.id, { onDelete: 'cascade' }),
    precedentId: uuid('precedent_id').notNull(),
    addedBy: uuid('added_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    note: text('note'),
    attachedAt: timestamp('attached_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.matterId, t.precedentId] }),
    byMatter: index('matter_precedents_matter_idx').on(t.matterId),
  }),
);

export type MatterPrecedent = typeof matterPrecedents.$inferSelect;
export type NewMatterPrecedent = typeof matterPrecedents.$inferInsert;
