/**
 * Evidence — files and other artefacts that support the facts of a matter.
 *
 * The DSL is content-agnostic: it stores metadata and references but never
 * embeds binary content. Storage and retrieval live in the document /
 * object-storage layer; the DSL only points at the canonical location.
 */
import { z } from 'zod';
import {
  ConfidenceSchema,
  ISODateTimeSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_EVIDENCE_TYPES = [
  'screenshot',
  'call_log',
  'sms',
  'email',
  'contract',
  'invoice',
  'identity_document',
  'bank_record',
  'official_response',
  'witness',
  'photograph',
  'video',
  'audio_recording',
  'medical_report',
  'expert_report',
  'social_media_post',
  'webpage_snapshot',
  'shipment_record',
  'payment_receipt',
  'other',
] as const;

export type EvidenceType = (typeof KNOWN_EVIDENCE_TYPES)[number];
export const EvidenceTypeSchema = z.enum(KNOWN_EVIDENCE_TYPES);

/** Where the evidence physically lives. */
export const EvidenceStorageRefSchema = z.union([
  z.object({
    kind: z.literal('object_storage'),
    bucket: z.string().min(1),
    key: z.string().min(1),
    contentType: z.string().min(1).optional(),
    sizeBytes: z.number().int().nonnegative().optional(),
    sha256: z.string().length(64).regex(/^[a-f0-9]{64}$/i).optional(),
  }),
  z.object({
    kind: z.literal('external_url'),
    url: z.string().url(),
    fetchedAt: ISODateTimeSchema.optional(),
  }),
  z.object({
    kind: z.literal('text_inline'),
    /** Use only for tiny artefacts (e.g. an SMS message). Cap at 16 KB. */
    text: z.string().min(1).max(16_384),
  }),
  z.object({
    kind: z.literal('placeholder'),
    /** Used when the user mentions evidence they will provide later. */
    placeholder: z.literal(true),
  }),
]);
export type EvidenceStorageRef = z.infer<typeof EvidenceStorageRefSchema>;

export const EvidenceSchema = z.object({
  id: idSchema(ID_PREFIXES.evidence),
  type: EvidenceTypeSchema,
  /** Short human-readable label, e.g. "İYS opt-out screenshot 2026-04-12". */
  label: ShortLabelSchema,
  description: z.string().max(5_000).optional(),
  /** When the underlying event occurred (NOT when the file was uploaded). */
  occurredAt: ISODateTimeSchema.optional(),
  storage: EvidenceStorageRefSchema,
  /** Ids of the facts this evidence supports. */
  supportsFactIds: z.array(idSchema(ID_PREFIXES.fact)).default([]),
  /** Provenance — who supplied this evidence. */
  source: z
    .object({
      kind: z.enum(['user_upload', 'agent_retrieved', 'lawyer_supplied', 'third_party', 'system']),
      reference: z.string().max(1_024).optional(),
    })
    .optional(),
  /** If the agent inferred this evidence rather than the user supplying it. */
  agentConfidence: ConfidenceSchema.optional(),
  tags: z.array(ShortLabelSchema).default([]),
  metadata: MetadataSchema.default({}),
  /** If the user has agreed this evidence may be attached to dispatches. */
  releaseConsent: z.boolean().default(false),
  customTypeCode: z.string().min(1).max(128).optional(),
});
export type Evidence = z.infer<typeof EvidenceSchema>;
