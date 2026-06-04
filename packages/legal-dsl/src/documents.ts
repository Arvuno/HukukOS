/**
 * Output document metadata.
 *
 * The DSL records *metadata* about each generated artefact — never the binary
 * contents. Document storage is handled by the document-generator and the
 * object-storage layer. Every output traces back to the petition sections,
 * facts, legal sources, and precedents that produced it.
 */
import { z } from 'zod';
import {
  ISODateTimeSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { LanguageCodeSchema } from './jurisdiction.js';
import { LegalWorkflowTypeSchema } from './workflows.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_OUTPUT_FORMATS = ['docx', 'pdf', 'plain_text', 'markdown', 'html', 'json'] as const;
export type OutputFormat = (typeof KNOWN_OUTPUT_FORMATS)[number];
export const OutputFormatSchema = z.enum(KNOWN_OUTPUT_FORMATS);

export const KNOWN_OUTPUT_STATUSES = [
  'pending',
  'generating',
  'generated',
  'failed',
  'superseded',
] as const;
export type OutputStatus = (typeof KNOWN_OUTPUT_STATUSES)[number];
export const OutputStatusSchema = z.enum(KNOWN_OUTPUT_STATUSES);

export const OutputDocumentMetadataSchema = z.object({
  id: idSchema(ID_PREFIXES.output),
  workflowType: LegalWorkflowTypeSchema,
  format: OutputFormatSchema,
  language: LanguageCodeSchema,
  title: ShortLabelSchema,
  status: OutputStatusSchema.default('pending'),
  /** TASLAK invariant — see docs/architecture/overview.md. */
  isDraft: z.literal(true),
  /** Section ids the output was assembled from (in order). */
  composedFromSectionIds: z.array(idSchema(ID_PREFIXES.section)).default([]),
  /** Object-storage pointer, set once the document is materialised. */
  storage: z
    .object({
      bucket: z.string().min(1),
      key: z.string().min(1),
      contentType: z.string().min(1),
      sizeBytes: z.number().int().nonnegative().optional(),
      sha256: z.string().length(64).regex(/^[a-f0-9]{64}$/i).optional(),
    })
    .optional(),
  generatedAt: ISODateTimeSchema.optional(),
  /** Template identifier that produced the output. */
  templateId: z.string().min(1).max(256).optional(),
  /** Free-form failure reason when status is `failed`. */
  failureReason: z.string().max(5_000).optional(),
  metadata: MetadataSchema.default({}),
});
export type OutputDocumentMetadata = z.infer<typeof OutputDocumentMetadataSchema>;
