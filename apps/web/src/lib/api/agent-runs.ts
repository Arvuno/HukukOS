import type { z } from 'zod';
import { request } from './client';
import { type AdvanceInput, AgentRun, AgentRunList } from './schemas/agent-run';

export const agentRuns = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(AgentRunList, 'GET', `/matters/${matterId}/agent-runs`, undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(AgentRun, 'GET', `/agent-runs/${id}`, undefined, { signal }),
  advance: (id: string, body: z.infer<typeof AdvanceInput>) =>
    request(AgentRun, 'POST', `/agent-runs/${id}/advance`, body),
};
