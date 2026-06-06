import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useDocumentEdit } from '@/lib/hooks/use-document-edit';

const appendVersionMock = vi.fn();
vi.mock('@/lib/api', () => ({
  documents: {
    appendVersion: (...args: unknown[]) => appendVersionMock(...args),
  },
}));

const withQueryClient = (qc: QueryClient) =>
  ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );

const makeClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

describe('useDocumentEdit', () => {
  beforeEach(() => {
    appendVersionMock.mockReset();
  });

  it('appends a new version on save and invalidates versions list', async () => {
    const qc = makeClient();
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
    appendVersionMock.mockResolvedValue({
      id: 'ver_2',
      documentId: 'doc_1',
      version: 2,
      bodyJson: { text: 'v2' },
      plainText: 'v2',
      createdAt: '2026-06-06T00:00:00Z',
    });

    const { result } = renderHook(() => useDocumentEdit('doc_1'), {
      wrapper: withQueryClient(qc),
    });

    await act(async () => {
      await result.current.mutateAsync({
        bodyJson: { text: 'v2' },
        plainText: 'v2',
      });
    });

    expect(appendVersionMock).toHaveBeenCalledWith('doc_1', {
      bodyJson: { text: 'v2' },
      plainText: 'v2',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['document-versions', 'doc_1'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['documents', 'doc_1'],
    });
  });

  it('surfaces an error from the API without invalidating queries', async () => {
    const qc = makeClient();
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
    appendVersionMock.mockRejectedValueOnce(new Error('boom'));

    const { result } = renderHook(() => useDocumentEdit('doc_1'), {
      wrapper: withQueryClient(qc),
    });

    act(() => {
      result.current.mutate({ bodyJson: { text: 'x' } });
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
