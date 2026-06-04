/**
 * Authorities and routing.
 *
 * An `AuthorityType` is the abstract class of body that handles a matter
 * (CIMER, KVKK, prosecutor, civil court, …). `AuthorityRouting` is the
 * concrete decision: "for this matter, file with this specific authority,
 * via this channel, by this deadline".
 */
import { z } from 'zod';
import { JurisdictionCodeSchema } from './jurisdiction.js';
import { ConfidenceSchema, ISODateTimeSchema, ShortLabelSchema } from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_AUTHORITY_TYPES = [
  'CIMER',
  'KVKK_AUTHORITY',
  'TRADE_MINISTRY',
  'CONSUMER_ARBITRATION_COMMITTEE',
  'PROSECUTOR_OFFICE',
  'CIVIL_COURT',
  'ADMINISTRATIVE_COURT',
  'BANK_INTERNAL_COMPLAINT',
  'BTK',
  'EMPLOYMENT_AGENCY',
  'TAX_OFFICE',
  'LANDLORD_DIRECT',
  'OPPOSING_PARTY_DIRECT',
  'OTHER',
] as const;

export type AuthorityType = (typeof KNOWN_AUTHORITY_TYPES)[number];

export const AuthorityTypeSchema = z.enum(KNOWN_AUTHORITY_TYPES);

/** Channels through which a matter can be dispatched. */
export const KNOWN_DISPATCH_CHANNELS = [
  'online_portal',
  'uyap',
  'postal_mail',
  'notary',
  'email',
  'in_person',
  'phone',
  'other',
] as const;

export type DispatchChannel = (typeof KNOWN_DISPATCH_CHANNELS)[number];
export const DispatchChannelSchema = z.enum(KNOWN_DISPATCH_CHANNELS);

/**
 * A candidate routing for a matter. A matter can have several routings
 * proposed by the agent — the user (or their lawyer) selects which one to
 * execute, and the others remain as alternatives.
 */
export const AuthorityRoutingSchema = z.object({
  id: idSchema(ID_PREFIXES.routing),
  authority: AuthorityTypeSchema,
  authorityLabel: ShortLabelSchema.optional(),
  jurisdiction: JurisdictionCodeSchema,
  channel: DispatchChannelSchema,
  /** Optional URL or address for the chosen channel. */
  endpoint: z.string().min(1).max(1_024).optional(),
  /** Why this authority — short rationale rendered to the user. */
  rationale: z.string().min(1).max(2_000),
  /**
   * Agent confidence that this authority is correct for the matter.
   * Lower than ~0.6 should typically be flagged for lawyer review.
   */
  confidence: ConfidenceSchema,
  /** ISO timestamp for the dispatch deadline, if any. */
  deadlineAt: ISODateTimeSchema.optional(),
  /**
   * If the canonical AuthorityType is `OTHER`, this carries an
   * adapter-specific code so downstream tools can still route correctly.
   */
  customAuthorityCode: z.string().min(1).max(128).optional(),
  /** Free-form notes — e.g. expected reply window, fee, etc. */
  notes: z.string().max(5_000).optional(),
  isPrimary: z.boolean().default(false),
});
export type AuthorityRouting = z.infer<typeof AuthorityRoutingSchema>;
