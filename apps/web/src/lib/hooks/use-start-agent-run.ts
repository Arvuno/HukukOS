'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { agentRuns } from '@/lib/api';
import type { StartAgentRunT, AgentRunT } from '@/lib/api/schemas/agent-run';

export function useStartAgentRun(matterId: string) {
  const qc = useQueryClient();
  return useMutation<AgentRunT, Error, StartAgentRunT>({
    mutationFn: (body) => agentRuns.start(matterId, body),
    onSuccess: (run) => {
      qc.invalidateQueries({ queryKey: ['agent-runs', 'matter', matterId] });
      qc.setQueryData(['agent-runs', run.id], run);
    },
  });
}
