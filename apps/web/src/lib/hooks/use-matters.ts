'use client';

import { useQuery } from '@tanstack/react-query';
import { matters } from '@/lib/api';
import type { MatterT } from '@/lib/api/schemas/matter';

export function useMatters() {
  return useQuery<MatterT[]>({
    queryKey: ['matters'],
    queryFn: ({ signal }) => matters.list(signal),
  });
}

export function useMatter(id: string) {
  return useQuery<MatterT>({
    queryKey: ['matters', id],
    queryFn: ({ signal }) => matters.get(id, signal),
    enabled: Boolean(id),
  });
}
