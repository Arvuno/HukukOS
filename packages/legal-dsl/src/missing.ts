/**
 * Missing-information questions.
 *
 * When the agent identifies a gap (e.g. "we need the contract date"), it
 * records a `MissingInformationQuestion`. These are shown to the user as a
 * follow-up form; once answered, the answer is materialised as a new
 * Fact / Evidence / Party / etc. and the question is marked `resolved`.
 */
import { z } from 'zod';
import {
  ISODateTimeSchema,
  LongTextSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

export const KNOWN_QUESTION_KINDS = [
  'short_text',
  'long_text',
  'date',
  'date_range',
  'amount',
  'yes_no',
  'single_choice',
  'multi_choice',
  'file_upload',
  'party_contact',
  'identifier',
  'other',
] as const;

export type QuestionKind = (typeof KNOWN_QUESTION_KINDS)[number];
export const QuestionKindSchema = z.enum(KNOWN_QUESTION_KINDS);

export const MissingInformationQuestionSchema = z.object({
  id: idSchema(ID_PREFIXES.question),
  kind: QuestionKindSchema,
  /** The question, in the user's language. */
  prompt: ShortLabelSchema,
  /** Longer context shown alongside the prompt, if needed. */
  context: LongTextSchema.optional(),
  /** Why this question matters — used in UI tooltips. */
  rationale: z.string().max(2_000).optional(),
  /** Options for single_choice / multi_choice questions. */
  options: z
    .array(
      z.object({
        value: z.string().min(1).max(256),
        label: ShortLabelSchema,
      }),
    )
    .optional(),
  /** If true, the matter cannot advance to drafting without an answer. */
  required: z.boolean().default(true),
  /** Where the answer should be materialised once collected. */
  materialiseAs: z
    .enum(['fact', 'evidence', 'party', 'claim', 'metadata'])
    .default('fact'),
  /** Free-form pointer (e.g. JSON path) for the materialise step. */
  materialisePath: z.string().max(512).optional(),
  resolved: z.boolean().default(false),
  resolvedAt: ISODateTimeSchema.optional(),
  /** The user's answer (if resolved). Loosely typed to keep the schema flexible. */
  answer: z.unknown().optional(),
  /** Priority ordering (lower = sooner). */
  ordinal: z.number().int().nonnegative().optional(),
  customKindCode: z.string().min(1).max(128).optional(),
  metadata: MetadataSchema.default({}),
});
export type MissingInformationQuestion = z.infer<typeof MissingInformationQuestionSchema>;
