import { z } from 'zod';
import { request } from './client';

/**
 * POST /v1/matters/:id/retrieve — engine's hybrid retrieval.
 * Returns scored candidates the agent can use to ground the draft.
 */
const RetrievalItem = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  locator: z.string().optional(),
  quote: z.string().optional(),
  source: z.string().optional(),
  score: z.number().min(0).max(1),
});
export type RetrievalItemT = z.infer<typeof RetrievalItem>;

const RetrievalResult = z.object({
  matterId: z.string().optional(),
  query: z.string(),
  items: z.array(RetrievalItem),
});
export type RetrievalResultT = z.infer<typeof RetrievalResult>;

export const retrieve = {
  run: (
    matterId: string,
    body: { query: string; limit?: number; strategy?: 'hybrid' | 'lexical' | 'semantic' },
  ) => request(RetrievalResult, 'POST', `/v1/matters/${matterId}/retrieve`, body),
};
