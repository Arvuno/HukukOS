import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAgentRunStream } from '@/lib/hooks/use-agent-run-stream';
import type { ReactNode } from 'react';

class FakeEventSource {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  close = vi.fn();
  emit(data: string) { this.onmessage?.({ data } as MessageEvent); }
}

const wrapper = (qc: QueryClient) => ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);

describe('useAgentRunStream', () => {
  it('applies step:completed events to the cached run', async () => {
    const qc = new QueryClient();
    qc.setQueryData(['agent-runs', 'r1'], {
      id: 'r1',
      matterId: 'm1',
      persona: 'citizen_assistant',
      workflow: 'w',
      status: 'running',
      confidence: 0.5,
      warnings: [],
      errors: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      steps: [],
    });
    const fakeSource = new FakeEventSource();
    renderHook(() => useAgentRunStream('r1', { factory: () => fakeSource as unknown as EventSource }), {
      wrapper: wrapper(qc),
    });
    fakeSource.emit(JSON.stringify({
      type: 'step:completed',
      runId: 'r1',
      step: { id: 's1', index: 0, kind: 'intake', label: 'Bilgi alma', status: 'succeeded', startedAt: '2026-06-05T08:00:00.000+03:00' },
    }));
    await waitFor(() => {
      const data = qc.getQueryData<{ steps: { id: string }[] }>(['agent-runs', 'r1']);
      expect(data?.steps).toHaveLength(1);
      expect(data?.steps[0]?.id).toBe('s1');
    });
  });

  it('is a no-op when runId is undefined', () => {
    const qc = new QueryClient();
    const factory = vi.fn();
    renderHook(() => useAgentRunStream(undefined, { factory }), { wrapper: wrapper(qc) });
    expect(factory).not.toHaveBeenCalled();
  });

  it('settles cache on run:finished', async () => {
    const qc = new QueryClient();
    qc.setQueryData(['agent-runs', 'r1'], { id: 'r1', status: 'running', steps: [] });
    const fakeSource = new FakeEventSource();
    renderHook(() => useAgentRunStream('r1', { factory: () => fakeSource as unknown as EventSource }), {
      wrapper: wrapper(qc),
    });
    const finalRun = { id: 'r1', status: 'succeeded', confidence: 0.95, steps: [] };
    fakeSource.emit(JSON.stringify({ type: 'run:finished', runId: 'r1', run: finalRun }));
    await waitFor(() => {
      const data = qc.getQueryData<{ status: string }>(['agent-runs', 'r1']);
      expect(data?.status).toBe('succeeded');
    });
  });
});
