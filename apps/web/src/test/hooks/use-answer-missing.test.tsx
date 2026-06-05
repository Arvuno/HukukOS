import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useAnswerMissing } from '@/lib/hooks/use-answer-missing';

const patchMock = vi.fn();
vi.mock('@/lib/api', () => ({
  matters: {
    patch: (...args: unknown[]) => patchMock(...args),
  },
}));

const wrapper = (qc: QueryClient) =>
  ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );

describe('useAnswerMissing', () => {
  beforeEach(() => {
    patchMock.mockReset();
    patchMock.mockResolvedValue({
      id: 'mat_1',
      title: 't',
      jurisdiction: 'TR',
      domain: null,
      workflowType: null,
      status: 'draft',
      structuredDslJson: { answers: { q1: 'cevap' } },
      dslSchemaVersion: '1.0',
      createdAt: '2026-06-01T00:00:00Z',
      updatedAt: '2026-06-05T00:00:00Z',
    });
  });

  it('optimistically updates the cache before the request resolves', async () => {
    const localQc = new QueryClient();
    const key = ['matters', 'mat_1'];
    localQc.setQueryData(key, {
      id: 'mat_1',
      title: 't',
      jurisdiction: 'TR' as const,
      domain: null,
      workflowType: null,
      status: 'draft',
      structuredDslJson: { foo: 'bar' },
      dslSchemaVersion: '1.0',
      createdAt: '2026-06-01T00:00:00Z',
      updatedAt: '2026-06-05T00:00:00Z',
    });

    const { result } = renderHook(() => useAnswerMissing('mat_1'), {
      wrapper: wrapper(localQc),
    });

    act(() => {
      result.current.mutate({ q1: 'cevap' });
    });

    // Optimistic update should be visible immediately
    const data = localQc.getQueryData<{
      structuredDslJson: { answers?: unknown; foo?: string };
    }>(key);
    expect(data?.structuredDslJson.answers).toEqual({ q1: 'cevap' });
    expect(data?.structuredDslJson.foo).toBe('bar');

    await waitFor(() => {
      expect(patchMock).toHaveBeenCalledWith(
        'mat_1',
        expect.objectContaining({
          structuredDslJson: expect.objectContaining({ answers: { q1: 'cevap' } }),
        }),
      );
    });
  });

  it('rolls back optimistic state on error', async () => {
    patchMock.mockRejectedValueOnce(new Error('network'));

    const localQc = new QueryClient();
    const key = ['matters', 'mat_1'];
    const initial = {
      id: 'mat_1',
      title: 't',
      jurisdiction: 'TR' as const,
      domain: null,
      workflowType: null,
      status: 'draft',
      structuredDslJson: { original: true },
      dslSchemaVersion: '1.0',
      createdAt: '2026-06-01T00:00:00Z',
      updatedAt: '2026-06-05T00:00:00Z',
    };
    localQc.setQueryData(key, initial);

    const { result } = renderHook(() => useAnswerMissing('mat_1'), {
      wrapper: wrapper(localQc),
    });

    act(() => {
      result.current.mutate({ q1: 'cevap' });
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    // After error, cache restored
    const data = localQc.getQueryData<{
      structuredDslJson: { original?: boolean; answers?: unknown };
    }>(key);
    expect(data?.structuredDslJson.original).toBe(true);
    expect(data?.structuredDslJson.answers).toBeUndefined();
  });
});
