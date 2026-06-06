'use client';

import { useMutation } from '@tanstack/react-query';
import { retrieve } from '@/lib/api/retrieve';

export type RetrievalInput = {
  query: string;
  limit?: number;
  strategy?: 'hybrid' | 'lexical' | 'semantic';
};

export const useRetrieval = (matterId: string) =>
  useMutation({
    mutationFn: (input: RetrievalInput) => retrieve.run(matterId, input),
  });
