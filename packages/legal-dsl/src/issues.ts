/**
 * Legal issue classification.
 *
 * A `LegalIssue` is a coarse-to-fine classification: domain + specific issue
 * code. Multiple issues can exist on a single matter (e.g. an İYS spam case
 * is both `commercial_electronic_communication.unsolicited_marketing` and
 * `kvkk_data_protection.unauthorised_processing`).
 */
import { z } from 'zod';
import { LegalDomainSchema } from './domains.js';
import {
  ConfidenceSchema,
  LongTextSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

/**
 * Issue codes. Kept jurisdiction-agnostic at the type level — TR-specific
 * issues live in their own list and adapters can extend with their own.
 */
export const KNOWN_LEGAL_ISSUE_CODES = [
  // Commercial electronic communication / İYS
  'unsolicited_marketing',
  'iys_opt_out_violation',
  // KVKK
  'unauthorised_processing',
  'data_breach',
  'right_to_be_informed_violation',
  'right_to_deletion_violation',
  // Consumer
  'defective_product',
  'service_failure',
  'misleading_advertisement',
  'unfair_contract_term',
  // Landlord / tenant
  'deposit_withholding',
  'rent_increase_dispute',
  'eviction_dispute',
  'maintenance_obligation_breach',
  // Labor
  'unpaid_wages',
  'unlawful_termination',
  'overtime_violation',
  'mobbing',
  'severance_dispute',
  // Banking
  'unauthorised_transaction',
  'unfair_fee',
  'card_fraud',
  'credit_dispute',
  // Administrative
  'public_service_failure',
  'permit_denial',
  'administrative_silence',
  // Criminal
  'fraud',
  'threat',
  'insult',
  'breach_of_privacy',
  'identity_theft',
  'other',
] as const;

export type LegalIssueCode = (typeof KNOWN_LEGAL_ISSUE_CODES)[number];
export const LegalIssueCodeSchema = z.enum(KNOWN_LEGAL_ISSUE_CODES);

export const LegalIssueSchema = z.object({
  id: idSchema(ID_PREFIXES.issue),
  domain: LegalDomainSchema,
  code: LegalIssueCodeSchema,
  /** Short headline of the issue, used in routing rationale. */
  title: ShortLabelSchema,
  /** Full description of why this issue applies to the matter. */
  description: LongTextSchema.optional(),
  /** Facts that make this issue applicable. */
  triggeringFactIds: z.array(idSchema(ID_PREFIXES.fact)).default([]),
  /** Confidence the classifier assigns to this issue. */
  agentConfidence: ConfidenceSchema.optional(),
  /** True if the issue has been confirmed by a lawyer. */
  reviewed: z.boolean().default(false),
  customCode: z.string().min(1).max(128).optional(),
  customDomainCode: z.string().min(1).max(128).optional(),
  metadata: MetadataSchema.default({}),
});
export type LegalIssue = z.infer<typeof LegalIssueSchema>;
