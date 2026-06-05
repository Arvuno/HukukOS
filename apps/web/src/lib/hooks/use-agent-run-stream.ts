'use client';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createSseStream } from './sse';
import { agentRuns } from '@/lib/api';
import type { AgentRunT, AgentStepT } from '@/lib/api/schemas/agent-run';

type EngineEvent =
  | { type: 'run:status'; runId: string; status: AgentRunT['status'] }
  | { type: 'step:started'; runId: string; step: AgentStepT }
  | { type: 'step:completed'; runId: string; step: AgentStepT }
  | { type: 'step:failed'; runId: string; stepId: string; error: string }
  | { type: 'step:progress'; runId: string; stepId: string; message: string; percent?: number }
  | { type: 'run:finished'; runId?: string; run?: AgentRunT };

export interface UseAgentRunStreamOpts {
  factory?: () => EventSource;
  enabled?: boolean;
}

export function useAgentRunStream(
  runId: string | undefined,
  opts: UseAgentRunStreamOpts = {},
): void {
  const qc = useQueryClient();
  useEffect(() => {
    if (!runId || opts.enabled === false) return;
    const key = ['agent-runs', runId];
    const close = createSseStream<EngineEvent>({
      url: agentRuns.eventsUrl(runId),
      factory: opts.factory,
      onEvent: (e) => {
        if (e.type === 'step:started' || e.type === 'step:completed') {
          qc.setQueryData<AgentRunT>(key, (prev) => {
            if (!prev) return prev;
            const others = prev.steps.filter((s) => s.id !== e.step.id);
            return { ...prev, steps: [...others, e.step] };
          });
        } else if (e.type === 'step:failed') {
          qc.setQueryData<AgentRunT>(key, (prev) =>
            prev ? {
              ...prev,
              steps: prev.steps.map((s) =>
                s.id === e.stepId ? { ...s, status: 'failed', error: e.error } : s,
              ),
            } : prev,
          );
        } else if (e.type === 'run:status') {
          qc.setQueryData<AgentRunT>(key, (prev) => prev ? { ...prev, status: e.status } : prev);
        } else if (e.type === 'run:finished' && e.run) {
          qc.setQueryData(key, e.run);
        }
      },
    });
    return close;
  }, [runId, opts.factory, opts.enabled, qc]);
}
