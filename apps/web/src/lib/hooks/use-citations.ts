'use client';

import { useQuery } from '@tanstack/react-query';
import { citations } from '@/lib/api';
import type { CitationGroupT } from '@/lib/api/schemas/citation';

export function useCitationsForMatter(matterId: string | undefined) {
  return useQuery<CitationGroupT[]>({
    queryKey: ['citations', 'matter', matterId],
    queryFn: ({ signal }) => citations.listForMatter(matterId!, signal),
    enabled: Boolean(matterId),
  });
}
