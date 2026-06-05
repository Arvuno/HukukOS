import { request } from './client';
import { AgentRun, AgentRunList } from './schemas/agent-run';
import type { StartAgentRunT } from './schemas/agent-run';

export const agentRuns = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(AgentRunList, 'GET', `/v1/matters/${matterId}/agent-runs`, undefined, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    request(AgentRun, 'GET', `/v1/agent-runs/${id}`, undefined, { signal }),

  start: (matterId: string, body: StartAgentRunT, signal?: AbortSignal) =>
    request(AgentRun, 'POST', `/v1/matters/${matterId}/agent-runs`, body, { signal }),

  /** Build the SSE URL — used by useAgentRunStream (Task 1.4). */
  eventsUrl: (id: string) =>
    `${typeof window !== 'undefined' ? window.location.origin : ''}/v1/agent-runs/${id}/events`,
};
