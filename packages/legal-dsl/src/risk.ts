/**
 * Risk flags.
 *
 * A `RiskFlag` is a structured warning attached to a matter — a missing
 * deadline, a self-incrimination concern, a jurisdictional doubt. Risk flags
 * are surfaced in the UI and MUST be visible to the lawyer reviewing the
 * draft before dispatch.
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

export const KNOWN_RISK_LEVELS = ['low', 'medium', 'high', 'critical'] as const;
export type RiskLevel = (typeof KNOWN_RISK_LEVELS)[number];
export const RiskLevelSchema = z.enum(KNOWN_RISK_LEVELS);

export const KNOWN_RISK_CATEGORIES = [
  'deadline_imminent',
  'deadline_missed',
  'self_incrimination',
  'conflict_of_interest',
  'insufficient_evidence',
  'jurisdictional_doubt',
  'standing_doubt',
  'statute_of_limitations',
  'cost_disproportionate',
  'privacy_exposure',
  'safety_concern',
  'regulatory_change',
  'unverified_identity',
  'other',
] as const;

export type RiskCategory = (typeof KNOWN_RISK_CATEGORIES)[number];
export const RiskCategorySchema = z.enum(KNOWN_RISK_CATEGORIES);

export const RiskFlagSchema = z.object({
  id: idSchema(ID_PREFIXES.risk),
  level: RiskLevelSchema,
  category: RiskCategorySchema,
  title: ShortLabelSchema,
  description: LongTextSchema,
  /** Recommended mitigation step, if any. */
  mitigation: z.string().max(5_000).optional(),
  /** When this risk becomes acute (e.g. deadline timestamp). */
  triggersAt: ISODateTimeSchema.optional(),
  /** Confidence the agent has that this risk is real. */
  agentConfidence: ConfidenceSchema.optional(),
  /** Whether the lawyer has reviewed and acknowledged the risk. */
  acknowledged: z.boolean().default(false),
  acknowledgedAt: ISODateTimeSchema.optional(),
  customCategoryCode: z.string().min(1).max(128).optional(),
  metadata: MetadataSchema.default({}),
});
export type RiskFlag = z.infer<typeof RiskFlagSchema>;
