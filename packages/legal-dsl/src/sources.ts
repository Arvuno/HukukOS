/**
 * References to legal sources and precedents.
 *
 * `LegalSourceReference` points at a statute / regulation. `PrecedentReference`
 * points at a court decision. Both wrap the canonical refs from `statute.ts`
 * and `case.ts` so the rest of the DSL can carry traceable pointers without
 * duplicating their definitions.
 */
import { z } from 'zod';
import { ArticleRefSchema, StatuteRefSchema } from './statute.js';
import { CaseDecisionSchema } from './case.js';
import {
  ConfidenceSchema,
  LongTextSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

/**
 * A reference to a statute / article. The `passageQuote` is the verbatim
 * text that grounds the claim — it MUST come from a real retrieval, never
 * be paraphrased or fabricated by the model.
 */
export const LegalSourceReferenceSchema = z.object({
  id: idSchema(ID_PREFIXES.source),
  /** Either a whole statute or a specific article. */
  ref: z.union([ArticleRefSchema, StatuteRefSchema]),
  /** Short label for inline display ("TBK m. 11"). */
  label: ShortLabelSchema,
  /** Verbatim passage used as support. */
  passageQuote: LongTextSchema,
  /** Canonical URL for the source. */
  url: z.string().url().optional(),
  /** How the model is using this reference. */
  usage: z.enum(['primary_basis', 'supporting', 'analogy', 'background']).default('supporting'),
  /** Retrieval confidence for this reference. */
  retrievalScore: z.number().min(0).max(1).optional(),
  /** Agent's confidence that this reference applies to this matter. */
  agentConfidence: ConfidenceSchema.optional(),
  metadata: MetadataSchema.default({}),
});
export type LegalSourceReference = z.infer<typeof LegalSourceReferenceSchema>;

/**
 * A reference to a precedent (court decision). Same grounding contract as
 * `LegalSourceReference` — the `passageQuote` must come from real retrieval.
 */
export const PrecedentReferenceSchema = z.object({
  id: idSchema(ID_PREFIXES.precedent),
  decision: CaseDecisionSchema,
  /** Short label for inline display ("Yarg. 13. HD 2020/123 E. 2021/456 K."). */
  label: ShortLabelSchema,
  /** Verbatim passage used as support. */
  passageQuote: LongTextSchema.optional(),
  /** How the precedent is being used. */
  usage: z.enum(['binding', 'persuasive', 'distinguished', 'background']).default('persuasive'),
  retrievalScore: z.number().min(0).max(1).optional(),
  agentConfidence: ConfidenceSchema.optional(),
  metadata: MetadataSchema.default({}),
});
export type PrecedentReference = z.infer<typeof PrecedentReferenceSchema>;
