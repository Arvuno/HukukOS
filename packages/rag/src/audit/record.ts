/**
 * recordRetrievalRun — persists a RetrievalRun to the audit_logs table.
 *
 * Uses the existing `audit_logs.details` JSONB column to store the run
 * payload. This avoids a dedicated `retrieval_runs` table for now and
 * keeps the data model additive.
 */
import type { RetrievalRun } from './run.js';
import type { SqlClient } from '../adapters/full-text/sql-client.js';

export interface RecordRetrievalRunInput {
  matterId?: string;
  run: RetrievalRun;
}

export interface RecordRetrievalRunDeps {
  sql: SqlClient;
}

export async function recordRetrievalRun(deps: RecordRetrievalRunDeps, input: RecordRetrievalRunInput): Promise<void> {
  const details = {
    retrieval: {
      runId: input.run.runId,
      kind: input.run.kind,
      query: input.run.query,
      filters: input.run.filters,
      steps: input.run.steps,
      confidence: input.run.confidence,
      resultIds: input.run.resultIds,
    },
    matterId: input.matterId ?? null,
  };
  await deps.sql.query(
    `INSERT INTO audit_logs (action, resource_kind, resource_id, details)
     VALUES ($1, $2, $3, $4)`,
    [
      'rag.retrieval.run',
      'retrieval_run',
      input.run.runId,
      JSON.stringify(details),
    ],
  );
}
