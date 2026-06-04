import { z } from 'zod';
import {
  AuthorityTypeSchema,
  LegalDomainSchema,
  LegalWorkflowTypeSchema,
  PetitionSectionTypeSchema,
} from '@hukukos/legal-dsl';

export const KNOWN_TONES = ['citizen_friendly', 'lawyer_professional'] as const;
export const ToneSchema = z.enum(KNOWN_TONES);
export type Tone = z.infer<typeof ToneSchema>;

export const KNOWN_FIELD_TYPES = ['string', 'date', 'money', 'enum', 'person', 'address'] as const;

export const FieldSpecSchema = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]*$/, 'field name must be snake_case'),
  type: z.enum(KNOWN_FIELD_TYPES),
  hint: z.string().min(1).max(500),
  example: z.string().optional(),
  required_when: z.object({ field: z.string(), equals: z.string() }).optional(),
});
export type FieldSpec = z.infer<typeof FieldSpecSchema>;

export const ValidationRuleSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('min_length'), value: z.number().int().positive() }),
  z.object({ kind: z.literal('max_length'), value: z.number().int().positive() }),
  z.object({ kind: z.literal('regex'), value: z.string(), message: z.string() }),
  z.object({ kind: z.literal('enum'), values: z.array(z.string()).min(1) }),
  z.object({ kind: z.literal('required_when'), field: z.string(), equals: z.string() }),
]);
export type ValidationRule = z.infer<typeof ValidationRuleSchema>;

export const SectionSpecSchema = z.object({
  key: z.union([PetitionSectionTypeSchema, z.string().min(1).max(64)]),
  title: z.string().min(1).max(200),
  purpose: z.string().min(1).max(2_000),
  required_facts: z.array(z.string()).default([]),
  allowed_sources: z
    .array(z.enum(['statute', 'precedent', 'regulation', 'official_response']))
    .default([]),
  citation_required: z.boolean().default(false),
  generator_instruction: z.string().min(1).max(2_000),
  validation_rules: z.array(ValidationRuleSchema).default([]),
  min_words: z.number().int().nonnegative().optional(),
  max_words: z.number().int().positive().optional(),
});
export type SectionSpec = z.infer<typeof SectionSpecSchema>;

export const OutputFormatSchema = z.object({
  paper: z.enum(['A4', 'Letter']).default('A4'),
  margins_mm: z
    .object({
      top: z.number().int().nonnegative().default(25),
      right: z.number().int().nonnegative().default(25),
      bottom: z.number().int().nonnegative().default(25),
      left: z.number().int().nonnegative().default(25),
    })
    .default({}),
  font_family: z.string().default('Times New Roman'),
  font_size_pt: z.number().int().positive().default(12),
});
export type OutputFormat = z.infer<typeof OutputFormatSchema>;

export const TemplateSchema = z.object({
  template_id: z.string().regex(/^[a-z]{2}-[a-z0-9-]+$/, 'template_id must be kebab-case with jurisdiction prefix'),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, 'version must be semver MAJOR.MINOR.PATCH'),
  jurisdiction: z.literal('TR'),
  domain: LegalDomainSchema,
  workflow_type: LegalWorkflowTypeSchema,
  target_authority: z.union([AuthorityTypeSchema, z.literal('ANY')]),
  tone: ToneSchema.default('lawyer_professional'),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(2_000),
  required_fields: z.array(FieldSpecSchema).default([]),
  optional_fields: z.array(FieldSpecSchema).default([]),
  sections: z.array(SectionSpecSchema).min(1),
  safety_notes: z.array(z.string().min(1).max(1_000)).default([]),
  output_format_rules: OutputFormatSchema.default({}),
  tone_notes: z.array(z.string().min(1).max(500)).default([]),
  superseded_by: z
    .string()
    .regex(/^[a-z]{2}-[a-z0-9-]+$/)
    .optional(),
  reviewed_by: z.string().optional(),
  reviewed_at: z.string().datetime().optional(),
});
export type Template = z.infer<typeof TemplateSchema>;

/** Default rendered text for the "header" section. */
export const DEFAULT_HEADER_TEXT = 'T.C.';
export const DEFAULT_BODY_PARAGRAPH = 'Yukarıda belirtilen nedenlerle gereğini saygılarımla arz ederim.';
