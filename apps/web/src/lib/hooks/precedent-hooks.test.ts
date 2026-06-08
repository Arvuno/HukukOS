import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { setupServer } from 'msw/node';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { precedentHandlers } from '@/mocks/handlers/precedent';
import {
  usePrecedentSearch, useAttachPrecedent, usePrecedentFeedback,
  useStartPrecedentAnalysis, useAttachedPrecedents,
} from './precedent-hooks';

const server = setupServer(...precedentHandlers);

const makeWrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

describe('precedent-hooks', () => {
  it('usePrecedentSearch returns items on success', async () => {
    const { result } = renderHook(() => usePrecedentSearch('m1'), { wrapper: makeWrapper() });
    await act(async () => {
      result.current.mutate({ query: 'sözleşmenin feshi' });
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items).toHaveLength(1);
  });

  it('useStartPrecedentAnalysis returns runId', async () => {
    const { result } = renderHook(() => useStartPrecedentAnalysis('m1'), { wrapper: makeWrapper() });
    await act(async () => { result.current.mutate({}); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.runId).toBe('run-1');
  });

  it('useAttachPrecedent returns attachedAt', async () => {
    const { result } = renderHook(() => useAttachPrecedent('m1'), { wrapper: makeWrapper() });
    await act(async () => { result.current.mutate({ precedentId: 'p1' }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.attachedAt).toBeTruthy();
  });

  it('usePrecedentFeedback returns createdAt', async () => {
    const { result } = renderHook(() => usePrecedentFeedback('m1', 'p1'), { wrapper: makeWrapper() });
    await act(async () => { result.current.mutate({ useful: true }); });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.createdAt).toBeTruthy();
  });

  it('useAttachedPrecedents returns empty list', async () => {
    const { result } = renderHook(() => useAttachedPrecedents('m1'), { wrapper: makeWrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([]);
  });
});
