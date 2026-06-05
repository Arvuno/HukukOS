'use client';

import { useQuery } from '@tanstack/react-query';
import { agentRuns } from '@/lib/api';
import type { AgentRunT } from '@/lib/api/schemas/agent-run';

export function useAgentRun(id: string | undefined) {
  return useQuery<AgentRunT>({
    queryKey: ['agent-runs', id],
    queryFn: ({ signal }) => agentRuns.get(id!, signal),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 2000;
      return data.status === 'running' ? 2000 : false;
    },
  });
}

export function useAgentRunsForMatter(matterId: string | undefined) {
  return useQuery<AgentRunT[]>({
    queryKey: ['agent-runs', 'matter', matterId],
    queryFn: ({ signal }) => agentRuns.listForMatter(matterId!, signal),
    enabled: Boolean(matterId),
  });
}
