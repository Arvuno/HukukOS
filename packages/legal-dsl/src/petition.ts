/**
 * Petition sections — structured units that compose a generated document.
 *
 * Sections are ordered, typed, and trace back to the underlying facts /
 * claims / legal sources / precedents. The document-generator package
 * renders this list to DOCX / PDF; templates may insert their own boilerplate
 * between sections but never invent new ones.
 */
import { z } from 'zod';
import {
  LongTextSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_PETITION_SECTION_TYPES = [
  'header',
  'addressing_authority',
  'parties',
  'subject',
  'facts',
  'legal_basis',
  'precedents',
  'claims',
  'evidence_list',
  'request',
  'signature_block',
  'attachments',
  'custom',
] as const;

export type PetitionSectionType = (typeof KNOWN_PETITION_SECTION_TYPES)[number];
export const PetitionSectionTypeSchema = z.enum(KNOWN_PETITION_SECTION_TYPES);

export const PetitionSectionSchema = z.object({
  id: idSchema(ID_PREFIXES.section),
  type: PetitionSectionTypeSchema,
  /** Display title (e.g. "OLAYLAR", "HUKUKİ DAYANAKLAR"). */
  title: ShortLabelSchema,
  /** Rendered body text for this section. */
  body: LongTextSchema,
  ordinal: z.number().int().nonnegative(),
  /** Trace links back into the matter. */
  refersToFactIds: z.array(idSchema(ID_PREFIXES.fact)).default([]),
  refersToClaimIds: z.array(idSchema(ID_PREFIXES.claim)).default([]),
  refersToLegalSourceIds: z.array(idSchema(ID_PREFIXES.source)).default([]),
  refersToPrecedentIds: z.array(idSchema(ID_PREFIXES.precedent)).default([]),
  refersToEvidenceIds: z.array(idSchema(ID_PREFIXES.evidence)).default([]),
  /** If true, the section is required for the document to be considered complete. */
  required: z.boolean().default(true),
  /** When `type === 'custom'`, an adapter-specific tag for the section. */
  customSectionCode: z.string().min(1).max(128).optional(),
  metadata: MetadataSchema.default({}),
});
export type PetitionSection = z.infer<typeof PetitionSectionSchema>;
