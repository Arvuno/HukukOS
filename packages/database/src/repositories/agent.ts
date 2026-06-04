/**
 * Agent and retrieval run repository.
 *
 * These tables are append-only at the application layer. The
 * repository functions are the only sanctioned write paths.
 */

import { eq, and, desc } from 'drizzle-orm';
import { ok, err, type Result } from '@hukukos/core';
import { ValidationError } from '@hukukos/core';
import type { Database } from '../client';
import {
  retrievalRuns,
  retrievalResults,
  agentRuns,
  agentSteps,
} from '../schema';

export interface CreateRetrievalRunInput {
  matterId?: string | null;
  agentStepId?: string | null;
  query: string;
  strategy?: 'hybrid' | 'lexical' | 'semantic';
  status?: 'pending' | 'running' | 'succeeded' | 'failed' | 'empty';
}

export type CreateRetrievalRunResult = Result<{ id: string }, ValidationError | Error>;

/** Insert a new retrieval run. */
export async function createRetrievalRun(
  db: Database,
  input: CreateRetrievalRunInput,
): Promise<CreateRetrievalRunResult> {
  if (!input.query) {
    return err(new ValidationError('query is required', { field: 'query' }));
  }
  try {
    const [row] = await db
      .insert(retrievalRuns)
      .values({
        matterId: input.matterId ?? null,
        agentStepId: input.agentStepId ?? null,
        query: input.query,
        strategy: input.strategy ?? 'hybrid',
        status: (input.status ?? 'pending') as never,
      })
      .returning({ id: retrievalRuns.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Mark a retrieval run as completed. */
export async function finalizeRetrievalRun(
  db: Database,
  input: {
    runId: string;
    status: 'succeeded' | 'failed' | 'empty';
    resultCount: number;
    durationMs: number;
    errorMessage?: string | null;
  },
): Promise<Result<{ id: string }, Error>> {
  try {
    const [row] = await db
      .update(retrievalRuns)
      .set({
        status: input.status as never,
        resultCount: input.resultCount,
        durationMs: input.durationMs,
        endedAt: new Date(),
        errorMessage: input.errorMessage ?? null,
      })
      .where(eq(retrievalRuns.id, input.runId))
      .returning({ id: retrievalRuns.id });
    if (!row) {
      return err(new Error('retrieval run not found'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Append a single result to a retrieval run. */
export async function appendRetrievalResult(
  db: Database,
  input: {
    runId: string;
    rank: number;
    hitType: 'chunk' | 'precedent';
    chunkId?: string | null;
    precedentId?: string | null;
    score: number;
    lexicalScore?: number | null;
    semanticScore?: number | null;
    snippet?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<Result<{ id: string }, Error>> {
  try {
    const [row] = await db
      .insert(retrievalResults)
      .values({
        runId: input.runId,
        rank: input.rank,
        hitType: input.hitType,
        chunkId: input.chunkId ?? null,
        precedentId: input.precedentId ?? null,
        score: input.score,
        lexicalScore: input.lexicalScore ?? null,
        semanticScore: input.semanticScore ?? null,
        snippet: input.snippet ?? null,
        metadata: input.metadata ?? {},
      })
      .returning({ id: retrievalResults.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** List the results of a retrieval run, ranked. */
export async function listRetrievalResults(db: Database, runId: string) {
  return db
    .select()
    .from(retrievalResults)
    .where(eq(retrievalResults.runId, runId))
    .orderBy(retrievalResults.rank);
}

export interface CreateAgentRunInput {
  matterId?: string | null;
  triggeredBy?: string | null;
  source?: 'api' | 'mcp' | 'worker' | 'web';
  input: string;
  status?: 'pending' | 'running' | 'succeeded' | 'failed' | 'refused';
  metadata?: Record<string, unknown>;
}

export type CreateAgentRunResult = Result<{ id: string }, ValidationError | Error>;

/** Insert a new agent run. */
export async function createAgentRun(
  db: Database,
  input: CreateAgentRunInput,
): Promise<CreateAgentRunResult> {
  if (!input.input) {
    return err(new ValidationError('input is required', { field: 'input' }));
  }
  try {
    const [row] = await db
      .insert(agentRuns)
      .values({
        matterId: input.matterId ?? null,
        triggeredBy: input.triggeredBy ?? null,
        source: input.source ?? 'api',
        input: input.input,
        status: (input.status ?? 'pending') as never,
        metadata: input.metadata ?? {},
      })
      .returning({ id: agentRuns.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Finalize an agent run. */
export async function finalizeAgentRun(
  db: Database,
  input: {
    runId: string;
    status: 'succeeded' | 'failed' | 'refused';
    output?: string | null;
    durationMs: number;
    errorMessage?: string | null;
  },
): Promise<Result<{ id: string }, Error>> {
  try {
    const [row] = await db
      .update(agentRuns)
      .set({
        status: input.status as never,
        output: input.output ?? null,
        durationMs: input.durationMs,
        endedAt: new Date(),
        errorMessage: input.errorMessage ?? null,
      })
      .where(eq(agentRuns.id, input.runId))
      .returning({ id: agentRuns.id });
    if (!row) {
      return err(new Error('agent run not found'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Append one step to an agent run. */
export async function appendAgentStep(
  db: Database,
  input: {
    runId: string;
    stepNumber: number;
    kind: string;
    input: Record<string, unknown>;
    output: Record<string, unknown>;
    notes?: string;
    durationMs?: number;
  },
): Promise<Result<{ id: string }, Error>> {
  try {
    const [row] = await db
      .insert(agentSteps)
      .values({
        runId: input.runId,
        stepNumber: input.stepNumber,
        kind: input.kind as never,
        input: input.input,
        output: input.output,
        notes: input.notes ?? null,
        durationMs: input.durationMs ?? null,
        endedAt: input.durationMs ? new Date() : null,
      })
      .returning({ id: agentSteps.id });
    if (!row) {
      return err(new Error('insert returned no row'));
    }
    return ok({ id: row.id });
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)));
  }
}

/** Fetch the steps of an agent run in order. */
export async function listAgentSteps(db: Database, runId: string) {
  return db
    .select()
    .from(agentSteps)
    .where(eq(agentSteps.runId, runId))
    .orderBy(agentSteps.stepNumber);
}

/** Recent agent runs for a matter (most recent first). */
export async function listMatterAgentRuns(db: Database, matterId: string) {
  return db
    .select()
    .from(agentRuns)
    .where(and(eq(agentRuns.matterId, matterId)))
    .orderBy(desc(agentRuns.startedAt));
}
