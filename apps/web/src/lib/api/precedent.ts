import { z } from 'zod';
import { request } from './client';
import {
  PrecedentAnalysisSchema,
  ResearchMemoSchema,
  MatterPrecedentRowSchema,
  type PrecedentAnalysisT,
  type ResearchMemoT,
  type MatterPrecedentRowT,
} from './schemas/precedent';

const SearchItemSchema = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  locator: z.string().optional(),
  quote: z.string().optional(),
  source: z.string().optional(),
  score: z.number().min(0).max(1),
});
export type SearchItemT = z.infer<typeof SearchItemSchema>;

const SearchResultSchema = z.object({ items: z.array(SearchItemSchema), total: z.number().optional() });
export type SearchResultT = z.infer<typeof SearchResultSchema>;

const RunQueuedSchema = z.object({ runId: z.string(), status: z.literal('queued') });
export type RunQueuedT = z.infer<typeof RunQueuedSchema>;

const AttachedListSchema = z.object({ items: z.array(MatterPrecedentRowSchema) });

export const precedent = {
  search: (body: { query: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
    request(SearchResultSchema, 'POST', '/v1/precedents/search', body),

  startAnalysis: (matterId: string, body: { query?: string; chamber?: string; dateFrom?: string; dateTo?: string; limit?: number }) =>
    request(RunQueuedSchema, 'POST', `/v1/matters/${matterId}/precedent-analysis`, body),

  startResearchMemo: (matterId: string, body: { title?: string; topic?: string; precedentIds?: string[] }) =>
    request(RunQueuedSchema, 'POST', `/v1/matters/${matterId}/research-memo`, body),

  listAttached: (matterId: string) =>
    request(AttachedListSchema, 'GET', `/v1/matters/${matterId}/precedents`),

  attach: (matterId: string, body: { precedentId: string; note?: string }) =>
    request(z.object({ matterId: z.string(), precedentId: z.string(), attachedAt: z.string() }),
      'POST', `/v1/matters/${matterId}/precedents/attach`, body),

  feedback: (matterId: string, precedentId: string, body: { useful: boolean; note?: string }) =>
    request(z.object({ matterId: z.string(), precedentId: z.string(), useful: z.boolean(), createdAt: z.string() }),
      'POST', `/v1/matters/${matterId}/precedents/${precedentId}/feedback`, body),
};

// re-export the schemas so consumers can use them for validation
export { PrecedentAnalysisSchema, ResearchMemoSchema };
export type { PrecedentAnalysisT, ResearchMemoT, MatterPrecedentRowT };
