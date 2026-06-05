import { z } from 'zod';
import { Id, NonEmptyString } from './common';

export const Confidence = z.enum(['high', 'medium', 'low']);
export type ConfidenceT = z.infer<typeof Confidence>;

export const Citation = z.object({
  id: Id,
  sourceId: Id,
  sourceTitle: NonEmptyString,
  reference: NonEmptyString, // e.g. "6098 sayılı TBK m.417"
  excerpt: z.string(),
  confidence: Confidence,
  documentAnchor: z.string().optional(), // CSS selector
  url: z.string().url().optional(),
});
export type CitationT = z.infer<typeof Citation>;

export const CitationGroup = z.object({
  sourceId: Id,
  sourceTitle: NonEmptyString,
  citations: z.array(Citation),
});
export type CitationGroupT = z.infer<typeof CitationGroup>;

export const CitationList = z.array(CitationGroup);
