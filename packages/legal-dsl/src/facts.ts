/**
 * Facts — the verifiable, chronological backbone of every matter.
 *
 * Facts are the unit of citation: a Claim refers to FactIds, evidence
 * supports FactIds, and a generated petition's "Olaylar" section is rendered
 * from the matter's facts in chronological order.
 */
import { z } from 'zod';
import {
  ConfidenceSchema,
  ISODateTimeSchema,
  LongTextSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_FACT_KINDS = [
  'event',
  'communication',
  'transaction',
  'document_received',
  'document_sent',
  'observation',
  'admission',
  'damage',
  'other',
] as const;

export type FactKind = (typeof KNOWN_FACT_KINDS)[number];
export const FactKindSchema = z.enum(KNOWN_FACT_KINDS);

export const FactSchema = z.object({
  id: idSchema(ID_PREFIXES.fact),
  kind: FactKindSchema,
  /** Single-sentence summary — used as headline in generated documents. */
  summary: ShortLabelSchema,
  /** Full narrative. Multi-paragraph allowed. */
  narrative: LongTextSchema,
  /** When the fact actually happened. May be partial (year-only). */
  occurredAt: ISODateTimeSchema.optional(),
  /** Free-form date for cases where ISO is too precise. */
  occurredAtDescription: z.string().max(256).optional(),
  /** Where it happened. Free-form locality string. */
  location: z.string().max(512).optional(),
  /** Party ids relevant to this fact. */
  involvedPartyIds: z.array(idSchema(ID_PREFIXES.party)).default([]),
  /** Evidence ids that support this fact. */
  supportingEvidenceIds: z.array(idSchema(ID_PREFIXES.evidence)).default([]),
  /** True if the user is sure about this fact, false if it's an inference. */
  asserted: z.boolean().default(true),
  /** Confidence the agent assigns to this fact (0..1). */
  agentConfidence: ConfidenceSchema.optional(),
  /** Whether the fact is disputed by an opposing party. */
  disputed: z.boolean().default(false),
  tags: z.array(ShortLabelSchema).default([]),
  metadata: MetadataSchema.default({}),
  customKindCode: z.string().min(1).max(128).optional(),
});
export type Fact = z.infer<typeof FactSchema>;
