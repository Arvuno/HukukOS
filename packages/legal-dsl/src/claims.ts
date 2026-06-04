/**
 * Claims — what the claimant wants. Each claim is grounded in facts and
 * typically backed by one or more legal source references.
 */
import { z } from 'zod';
import {
  ConfidenceSchema,
  LongTextSchema,
  MetadataSchema,
  MoneyAmountSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_CLAIM_KINDS = [
  'monetary_compensation',
  'restitution',
  'specific_performance',
  'cease_and_desist',
  'declaratory',
  'injunctive',
  'administrative_remedy',
  'criminal_prosecution',
  'apology',
  'data_deletion',
  'data_correction',
  'other',
] as const;

export type ClaimKind = (typeof KNOWN_CLAIM_KINDS)[number];
export const ClaimKindSchema = z.enum(KNOWN_CLAIM_KINDS);

export const ClaimSchema = z.object({
  id: idSchema(ID_PREFIXES.claim),
  kind: ClaimKindSchema,
  /** Short headline of the relief sought. */
  title: ShortLabelSchema,
  /** Detailed description — fed into the petition's "Talep" section. */
  description: LongTextSchema,
  /** For monetary claims: the amount, including currency. */
  amount: MoneyAmountSchema.optional(),
  /** Facts that ground this claim. */
  supportingFactIds: z.array(idSchema(ID_PREFIXES.fact)).default([]),
  /** Legal source references that ground this claim. */
  supportingLegalSourceIds: z.array(idSchema(ID_PREFIXES.source)).default([]),
  /** Precedent references that ground this claim. */
  supportingPrecedentIds: z.array(idSchema(ID_PREFIXES.precedent)).default([]),
  /** Confidence the agent assigns that this claim is viable. */
  agentConfidence: ConfidenceSchema.optional(),
  /** Free notes for the lawyer reviewing the draft. */
  notes: z.string().max(5_000).optional(),
  /** Ordering hint — useful when claims must be listed in a fixed sequence. */
  ordinal: z.number().int().nonnegative().optional(),
  customKindCode: z.string().min(1).max(128).optional(),
  metadata: MetadataSchema.default({}),
});
export type Claim = z.infer<typeof ClaimSchema>;
