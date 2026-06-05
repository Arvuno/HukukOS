import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IntakeTab } from '@/components/workspace/intake-tab';

vi.mock('@/lib/mode', () => ({
  useMode: () => ({ isLawyer: false, isCitizen: true }),
}));

vi.mock('@/lib/hooks/use-start-agent-run', () => ({
  useStartAgentRun: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/lib/hooks/use-answer-missing', () => ({
  useAnswerMissing: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/lib/hooks/use-agent-run-stream', () => ({
  useAgentRunStream: () => undefined,
}));

const renderTab = (matterId: string, qc?: QueryClient) => {
  const client = qc ?? new QueryClient({
    defaultOptions: { queries: { retry: false, refetchInterval: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <IntakeTab matterId={matterId} />
    </QueryClientProvider>,
  );
};

describe('IntakeTab', () => {
  it('renders the composer when there are no runs', () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false, refetchInterval: false } },
    });
    qc.setQueryData(['matters', 'm1'], {
      id: 'm1',
      title: 'X davası',
      jurisdiction: 'TR',
      status: 'draft',
      structuredDslJson: {},
      dslSchemaVersion: '1.0',
      createdAt: '2026-06-05T00:00:00Z',
      updatedAt: '2026-06-05T00:00:00Z',
    });
    qc.setQueryData(['agent-runs', 'matter', 'm1'], { items: [] });
    renderTab('m1', qc);
    expect(screen.getByTestId('intake-tab')).toBeInTheDocument();
    expect(screen.getByTestId('intake-composer')).toBeInTheDocument();
  });

  it('renders the progress card after a run is pinned', () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false, refetchInterval: false } },
    });
    qc.setQueryData(['matters', 'm1'], {
      id: 'm1',
      title: 'X davası',
      jurisdiction: 'TR',
      status: 'intake_in_progress',
      structuredDslJson: {},
      dslSchemaVersion: '1.0',
      createdAt: '2026-06-05T00:00:00Z',
      updatedAt: '2026-06-05T00:00:00Z',
    });
    qc.setQueryData(['agent-runs', 'matter', 'm1'], {
      items: [
        {
          id: 'run_test_1',
          matterId: 'm1',
          persona: 'citizen_assistant',
          workflow: 'intake',
          status: 'running',
          confidence: 0.5,
          createdAt: '2026-06-05T00:00:00Z',
          updatedAt: '2026-06-05T00:00:00Z',
          steps: [
            { id: 's1', index: 0, kind: 'classify', label: 'Sınıflandır', status: 'succeeded', startedAt: '2026-06-05T00:00:00Z' },
            { id: 's2', index: 1, kind: 'intake', label: 'Bilgi topla', status: 'running', startedAt: '2026-06-05T00:00:01Z' },
          ],
          warnings: [],
          errors: [],
        },
      ],
    });
    renderTab('m1', qc);
    expect(screen.getByTestId('intake-progress')).toBeInTheDocument();
    expect(screen.getByText(/1 \/ 2 adım tamamlandı/)).toBeInTheDocument();
  });
});
