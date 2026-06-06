'use client';

import { useQuery } from '@tanstack/react-query';
import { matters } from '@/lib/api';
import type { LegalMatterT } from '@/lib/api/schemas/matter';

/**
 * Hooks return the array form. The API returns a paginated envelope
 * `{ items, nextCursor }`; we unwrap it once so consumers can use array methods
 * (filter, map, find, length) directly. Cursor is currently unused client-side.
 */
export function useMatters() {
  return useQuery<LegalMatterT[]>({
    queryKey: ['matters'],
    queryFn: async ({ signal }) => {
      const page = await matters.list(signal);
      return page.items;
    },
  });
}

export function useMatter(id: string) {
  return useQuery<LegalMatterT>({
    queryKey: ['matters', id],
    queryFn: ({ signal }) => matters.get(id, signal),
    enabled: Boolean(id),
  });
}
