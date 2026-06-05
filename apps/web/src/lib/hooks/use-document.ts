'use client';

import { useQuery } from '@tanstack/react-query';
import { documents } from '@/lib/api';
import type { DocumentT } from '@/lib/api/schemas/document';

export function useDocument(id: string | undefined) {
  return useQuery<DocumentT>({
    queryKey: ['documents', id],
    queryFn: ({ signal }) => documents.get(id!, signal),
    enabled: Boolean(id),
  });
}

export function useDocumentsForMatter(matterId: string | undefined) {
  return useQuery<DocumentT[]>({
    queryKey: ['documents', 'matter', matterId],
    queryFn: ({ signal }) => documents.listForMatter(matterId!, signal),
    enabled: Boolean(matterId),
  });
}
