'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { matters } from '@/lib/api';
import type { LegalMatterT } from '@/lib/api/schemas/matter';

const QUERY_KEY = (matterId: string) => ['matters', matterId] as const;

/**
 * PATCH answers to a matter's `structuredDslJson.answers` with optimistic UI.
 *
 * After success, the e2e workflow can be re-run; the engine picks up the
 * answers from the matter DSL. On error, the cache rolls back to the prior
 * state. Always invalidates on settle so server-truth wins.
 */
export function useAnswerMissing(matterId: string) {
  const qc = useQueryClient();
  const key = QUERY_KEY(matterId);
  return useMutation({
    mutationFn: (answers: Record<string, string>) =>
      matters.patch(matterId, {
        structuredDslJson: { answers, answersUpdatedAt: new Date().toISOString() },
      }),
    onMutate: (answers) => {
      void qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<LegalMatterT>(key);
      qc.setQueryData<LegalMatterT>(key, (old) => {
        if (!old) return old;
        return {
          ...old,
          structuredDslJson: {
            ...old.structuredDslJson,
            answers,
          },
        };
      });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: key });
    },
  });
}
