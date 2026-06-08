'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { precedent } from '@/lib/api/precedent';
import { useAgentRun } from './use-agent-run';

export const usePrecedentSearch = (_matterId: string) =>
  useMutation({
    mutationFn: (input: { query: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
      precedent.search(input).then((r) => r),
  });

export const useStartPrecedentAnalysis = (matterId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { query?: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
      precedent.startAnalysis(matterId, input).then((r) => r),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['precedent-analysis', matterId] }),
  });
};

export const useStartResearchMemo = (matterId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { title?: string; topic?: string; precedentIds?: string[] }) =>
      precedent.startResearchMemo(matterId, input).then((r) => r),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['research-memo', matterId] }),
  });
};

export const useAttachedPrecedents = (matterId: string) =>
  useQuery({
    queryKey: ['attached-precedents', matterId],
    queryFn: async () => (await precedent.listAttached(matterId)).items,
  });

export const useAttachPrecedent = (matterId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { precedentId: string; note?: string }) => precedent.attach(matterId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attached-precedents', matterId] }),
  });
};

export const usePrecedentFeedback = (matterId: string, precedentId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { useful: boolean; note?: string }) => precedent.feedback(matterId, precedentId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['precedent-feedback', matterId] }),
  });
};

/** Subscribe to a precedent analysis or memo run's streamed output. */
export const usePrecedentRun = (runId: string | null) => useAgentRun(runId ?? undefined);
