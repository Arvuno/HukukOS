import { z } from 'zod';

/**
 * Canonical identifier of a Turkish statute.
 * Number is the official law number (e.g. "6098" for TBK).
 */
export const StatuteRefSchema = z.object({
  source: z.literal('mevzuat'),
  number: z.string(), // "6098"
  kind: z.enum(['kanun', 'kanun_hukmunde_kararname', 'tuzuk', 'yonetmelik', 'teblig']),
});
export type StatuteRef = z.infer<typeof StatuteRefSchema>;

export const ArticleRefSchema = z.object({
  statute: StatuteRefSchema,
  article: z.string(), // "11", "12/A", "12/B f.1"
  paragraph: z.string().optional(),
});
export type ArticleRef = z.infer<typeof ArticleRefSchema>;

/**
 * A retrieved legal text. `quote` is the verbatim passage used as evidence;
 * never paraphrase a quote when constructing a citation.
 */
export interface LegalPassage {
  sourceId: string;
  ref: ArticleRef | StatuteRef;
  title: string;
  quote: string;
  /** URL of the canonical source, if available. */
  url?: string;
  /** Retrieval score from the underlying search. Higher = more relevant. */
  score?: number;
  retrievedAt: string; // ISO timestamp
}
