import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useStartAgentRun } from '@/lib/hooks/use-start-agent-run';

vi.mock('@/lib/api', () => ({
  agentRuns: {
    start: vi.fn().mockResolvedValue({
      id: 'run_1',
      matterId: 'mat_1',
      persona: 'citizen_assistant',
      workflow: 'intake',
      status: 'running',
      warnings: [],
      errors: [],
      confidence: 0,
      createdAt: '2026-06-05T10:00:00Z',
      updatedAt: '2026-06-05T10:00:00Z',
      steps: [],
    }),
  },
}));

const wrapper = (qc: QueryClient) => ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);

describe('useStartAgentRun', () => {
  let qc: QueryClient;
  beforeEach(() => {
    qc = new QueryClient();
    vi.clearAllMocks();
  });

  it('posts the start body and seeds the cache with the returned run', async () => {
    const { result } = renderHook(() => useStartAgentRun('mat_1'), { wrapper: wrapper(qc) });
    let returned: unknown;
    await act(async () => {
      returned = await result.current.mutateAsync({
        persona: 'citizen_assistant',
        workflow: 'intake',
        input: { rawInput: 'foo' },
      });
    });
    const { agentRuns } = await import('@/lib/api');
    expect(agentRuns.start).toHaveBeenCalledWith('mat_1', {
      persona: 'citizen_assistant',
      workflow: 'intake',
      input: { rawInput: 'foo' },
    });
    expect(qc.getQueryData(['agent-runs', 'run_1'])).toMatchObject({ id: 'run_1' });
    expect((returned as { id: string }).id).toBe('run_1');
  });
});
