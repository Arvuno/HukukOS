/**
 * Lawyer feedback on precedents surfaced for a matter.
 *
 * One row per (matter, precedent, user) recording whether the user
 * found the precedent useful and an optional free-text note. Used
 * to tune retrieval ranking and to surface disagreements between
 * lawyers working the same matter. The unique index enforces
 * upsert-by-user semantics.
 */

import {
  pgTable,
  text,
  timestamp,
  uuid,
  boolean,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { legalMatters } from './legal_matters';

export const precedentFeedback = pgTable(
  'precedent_feedback',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id').notNull().references(() => legalMatters.id, { onDelete: 'cascade' }),
    precedentId: uuid('precedent_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    useful: boolean('useful').notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqPerUser: uniqueIndex('precedent_feedback_matter_precedent_user_unique').on(
      t.matterId,
      t.precedentId,
      t.userId,
    ),
    byMatter: index('precedent_feedback_matter_idx').on(t.matterId),
    byUser: index('precedent_feedback_user_idx').on(t.userId),
  }),
);

export type PrecedentFeedback = typeof precedentFeedback.$inferSelect;
export type NewPrecedentFeedback = typeof precedentFeedback.$inferInsert;
