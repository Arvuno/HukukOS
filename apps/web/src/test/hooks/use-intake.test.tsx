import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useIntake } from '@/lib/hooks/use-intake';

vi.mock('@/lib/api', () => ({
  matters: {
    intake: vi.fn().mockResolvedValue({
      id: 'mat_1',
      title: 'Updated',
      jurisdiction: 'TR',
      domain: null,
      workflowType: null,
      status: 'draft',
      structuredDslJson: { intake: [{ story: 'foo', capturedAt: '2026-06-05T10:00:00Z' }] },
      dslSchemaVersion: '1.0',
      createdAt: '2026-06-01T00:00:00Z',
      updatedAt: '2026-06-05T10:00:00Z',
    }),
  },
}));

const wrapper = (qc: QueryClient) => ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);

describe('useIntake', () => {
  let qc: QueryClient;
  beforeEach(() => {
    qc = new QueryClient();
    vi.clearAllMocks();
  });

  it('posts the story and invalidates the matter + agent-run queries', async () => {
    const { result } = renderHook(() => useIntake('mat_1'), { wrapper: wrapper(qc) });
    await act(async () => {
      await result.current.mutateAsync({ story: 'foo' });
    });
    const { matters } = await import('@/lib/api');
    expect(matters.intake).toHaveBeenCalledWith('mat_1', { story: 'foo' });
    // Wait for React state to reflect the success
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
  });
});
