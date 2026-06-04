/**
 * Agent and retrieval run tables.
 *
 * Every agent run produces a row in `agent_runs` and a sequence of
 * `agent_steps` rows (one per plan/retrieve/reason/draft step). Every
 * retrieval step produces a `retrieval_run` and its `retrieval_results`.
 *
 * These tables are append-only: the application never updates a run
 * row in place. Status transitions are written as new events or
 * through an `endedAt` + `status` finalization, and steps are appended
 * to the log.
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
  real,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { legalMatters } from './legal_matters';
import {
  agentRunStatusEnum,
  agentStepKindEnum,
  retrievalStatusEnum,
} from './enums';

/** A single retrieval attempt. The result of a `retrieve` agent step. */
export const retrievalRuns = pgTable(
  'retrieval_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id').references(() => legalMatters.id, { onDelete: 'set null' }),
    /** Originating agent step, if any. */
    agentStepId: uuid('agent_step_id'),
    /** The query that was sent to retrieval. */
    query: text('query').notNull(),
    /** Strategy used, e.g. `hybrid`, `lexical`, `semantic`. */
    strategy: varchar('strategy', { length: 32 }).notNull().default('hybrid'),
    status: retrievalStatusEnum('status').notNull().default('pending'),
    /** Number of results returned. */
    resultCount: integer('result_count').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** Wall-clock duration in ms. */
    durationMs: integer('duration_ms'),
    errorMessage: text('error_message'),
  },
  (t) => ({
    matterIdx: index('retrieval_runs_matter_idx').on(t.matterId),
    statusIdx: index('retrieval_runs_status_idx').on(t.status),
    startedIdx: index('retrieval_runs_started_idx').on(t.startedAt),
  }),
);

/**
 * One result returned by a retrieval run. The combination of
 * `(runId, rank)` is unique.
 */
export const retrievalResults = pgTable(
  'retrieval_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id')
      .notNull()
      .references(() => retrievalRuns.id, { onDelete: 'cascade' }),
    /** Rank within the run, 1 = best. */
    rank: integer('rank').notNull(),
    /** Type of hit: `chunk` or `precedent`. */
    hitType: varchar('hit_type', { length: 16 }).notNull(),
    chunkId: uuid('chunk_id'),
    precedentId: uuid('precedent_id'),
    /** Hybrid score in [0, 1]. */
    score: real('score').notNull().default(0),
    /** Lexical sub-score, if hybrid. */
    lexicalScore: real('lexical_score'),
    /** Semantic sub-score, if hybrid. */
    semanticScore: real('semantic_score'),
    /** Verbatim snippet of the hit for human inspection. */
    snippet: text('snippet'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => ({
    runRankUnique: uniqueIndex('retrieval_results_run_rank_unique').on(t.runId, t.rank),
    runIdx: index('retrieval_results_run_idx').on(t.runId),
    chunkIdx: index('retrieval_results_chunk_idx').on(t.chunkId),
    precedentIdx: index('retrieval_results_precedent_idx').on(t.precedentId),
  }),
);

/**
 * One execution of the agent loop. The agent loop is
 * `retrieve → reason → answer`; the run captures the overall
 * outcome, including refusal.
 */
export const agentRuns = pgTable(
  'agent_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id').references(() => legalMatters.id, { onDelete: 'set null' }),
    /** Originating user (NULL for system). */
    triggeredBy: uuid('triggered_by').references(() => users.id, { onDelete: 'set null' }),
    /** Originating source: `api`, `mcp`, `worker`, `web`. */
    source: varchar('source', { length: 16 }).notNull().default('api'),
    /** The user query or task that triggered the run. */
    input: text('input').notNull(),
    status: agentRunStatusEnum('status').notNull().default('pending'),
    /** Final answer text, if produced. */
    output: text('output'),
    /** True if the run produced a draft. */
    isDraft: varchar('is_draft', { length: 8 }).notNull().default('true'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    durationMs: integer('duration_ms'),
    errorMessage: text('error_message'),
    /** Free-form structured metadata (model id, prompt version, etc.). */
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => ({
    matterIdx: index('agent_runs_matter_idx').on(t.matterId),
    statusIdx: index('agent_runs_status_idx').on(t.status),
    sourceIdx: index('agent_runs_source_idx').on(t.source),
    startedIdx: index('agent_runs_started_idx').on(t.startedAt),
  }),
);

/**
 * One step in an agent run. The order of steps is the order of
 * execution; `stepNumber` is monotonic per run starting at 1.
 */
export const agentSteps = pgTable(
  'agent_steps',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id')
      .notNull()
      .references(() => agentRuns.id, { onDelete: 'cascade' }),
    stepNumber: integer('step_number').notNull(),
    kind: agentStepKindEnum('kind').notNull(),
    /** Structured input to the step. */
    input: jsonb('input').$type<Record<string, unknown>>().notNull().default({}),
    /** Structured output of the step. */
    output: jsonb('output').$type<Record<string, unknown>>().notNull().default({}),
    /** Free-form notes, e.g. model reasoning excerpt. */
    notes: text('notes'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    durationMs: integer('duration_ms'),
  },
  (t) => ({
    runStepUnique: uniqueIndex('agent_steps_run_step_unique').on(t.runId, t.stepNumber),
    runIdx: index('agent_steps_run_idx').on(t.runId),
    kindIdx: index('agent_steps_kind_idx').on(t.kind),
  }),
);

export type RetrievalRun = typeof retrievalRuns.$inferSelect;
export type NewRetrievalRun = typeof retrievalRuns.$inferInsert;
export type RetrievalResult = typeof retrievalResults.$inferSelect;
export type NewRetrievalResult = typeof retrievalResults.$inferInsert;
export type AgentRun = typeof agentRuns.$inferSelect;
export type NewAgentRun = typeof agentRuns.$inferInsert;
export type AgentStep = typeof agentSteps.$inferSelect;
export type NewAgentStep = typeof agentSteps.$inferInsert;
