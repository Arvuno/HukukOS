/**
 * Parties — natural persons or legal entities involved in the matter.
 */
import { z } from 'zod';
import { JurisdictionCodeSchema } from './jurisdiction.js';
import {
  ISODateTimeSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_PARTY_ROLES = [
  'claimant',
  'respondent',
  'co_claimant',
  'co_respondent',
  'witness',
  'legal_representative',
  'expert',
  'third_party',
  'authority',
  'other',
] as const;

export type PartyRole = (typeof KNOWN_PARTY_ROLES)[number];
export const PartyRoleSchema = z.enum(KNOWN_PARTY_ROLES);

export const KNOWN_PARTY_KINDS = ['natural_person', 'legal_entity', 'public_authority', 'unknown'] as const;
export type PartyKind = (typeof KNOWN_PARTY_KINDS)[number];
export const PartyKindSchema = z.enum(KNOWN_PARTY_KINDS);

/**
 * Contact information — kept loose because the same person may have many
 * channels and not all are present at intake.
 */
export const PartyContactSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().min(3).max(64).optional(),
  address: z.string().max(2_048).optional(),
  /** e.g. UYAP / e-Devlet handle for digital correspondence. */
  digitalAddress: z.string().max(512).optional(),
});
export type PartyContact = z.infer<typeof PartyContactSchema>;

/**
 * Jurisdiction-specific identifiers (TCKN, MERSIS, VKN, etc.).
 * Stored as opaque strings — never validated for checksums here, that
 * belongs in a jurisdiction-specific adapter.
 */
export const PartyIdentifierSchema = z.object({
  kind: z.enum([
    'tc_kimlik',
    'mersis',
    'vergi_kimlik',
    'passport',
    'foreign_id',
    'other',
  ]),
  value: z.string().min(1).max(128),
  jurisdiction: JurisdictionCodeSchema,
  /** If the user has not confirmed this identifier, treat it as a hypothesis. */
  verified: z.boolean().default(false),
  customKindCode: z.string().min(1).max(128).optional(),
});
export type PartyIdentifier = z.infer<typeof PartyIdentifierSchema>;

export const PartySchema = z.object({
  id: idSchema(ID_PREFIXES.party),
  role: PartyRoleSchema,
  kind: PartyKindSchema,
  displayName: ShortLabelSchema,
  legalName: z.string().max(512).optional(),
  identifiers: z.array(PartyIdentifierSchema).default([]),
  contact: PartyContactSchema.optional(),
  jurisdiction: JurisdictionCodeSchema.optional(),
  /** True if the party is the user submitting the matter (self-claimant). */
  isSelf: z.boolean().default(false),
  /** Free notes — relationship to claimant, language preference, etc. */
  notes: z.string().max(5_000).optional(),
  metadata: MetadataSchema.default({}),
  addedAt: ISODateTimeSchema.optional(),
  customRoleCode: z.string().min(1).max(128).optional(),
});
export type Party = z.infer<typeof PartySchema>;
