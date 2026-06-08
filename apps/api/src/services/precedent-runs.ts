/**
 * Thin wrapper around AgentEngine that exposes the two precedent
 * workflows as plain async functions returning { runId, status }.
 *
 * The API route handler does not need to know about WorkflowRegistry,
 * AgentRunStore, or SSE — it just calls startPrecedentAnalysis / startResearchMemo.
 *
 * Note: the AgentEngine public surface uses `engine.run({ workflow, ... })`
 * (not `startRun`) and the engine constructor takes `tools` and
 * `workflows` as separate registries. The wrapper accepts the engine
 * instance so callers can compose it with their preferred registries.
 */
import { AgentEngine, type WorkflowRegistry, type AgentRunStore } from '@hukukos/agent-engine';

export interface PrecedentRunDeps {
  engine: AgentEngine;
  registry: WorkflowRegistry;
  store: AgentRunStore;
}

export class PrecedentRunService {
  constructor(private readonly deps: PrecedentRunDeps) {}

  async startPrecedentAnalysis(input: {
    matterId: string;
    query?: string;
    chamber?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  }): Promise<{ runId: string; status: 'queued' }> {
    const result = await this.deps.engine.run({
      workflow: 'precedent-analysis',
      matterId: input.matterId,
      persona: 'lawyer_co_pilot',
      input: {
        queryOrMatter: input.query ?? input.matterId,
        chamber: input.chamber,
        dateFrom: input.dateFrom,
        dateTo: input.dateTo,
        limit: input.limit ?? 10,
      },
    });
    if (!result.ok) {
      throw new Error(`precedent-analysis run failed: ${result.error.message}`);
    }
    return { runId: result.value.id, status: 'queued' };
  }

  async startResearchMemo(input: {
    matterId: string;
    title?: string;
    topic?: string;
    precedentIds?: string[];
  }): Promise<{ runId: string; status: 'queued' }> {
    const result = await this.deps.engine.run({
      workflow: 'research-memo',
      matterId: input.matterId,
      persona: 'lawyer_co_pilot',
      input: {
        matterId: input.matterId,
        title: input.title,
        topic: input.topic,
        precedentIds: input.precedentIds,
      },
    });
    if (!result.ok) {
      throw new Error(`research-memo run failed: ${result.error.message}`);
    }
    return { runId: result.value.id, status: 'queued' };
  }
}
