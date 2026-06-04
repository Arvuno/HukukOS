/**
 * LawyerReviewAgent — produce review notes for the lawyer.
 *
 * The lawyer-review workflow does NOT replace the lawyer's judgment. It
 * produces structured notes that a human reviewer can act on. The engine
 * never sets isSafeToShip=true based on this workflow; the lawyer must
 * approve.
 *
 * Steps:
 *  1. `summarise` — LLM call producing review notes (open questions,
 *                   risks, suggested edits).
 *  2. `finalize`  — Stores the notes.
 *
 * Personas: `lawyer_co_pilot` only — citizens cannot trigger this.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const LawyerReviewNoteSchema = z.object({
  topic: z
    .enum([
      'open_question',
      'risk',
      'suggested_edit',
      'citation_check',
      'factual_check',
      'tone',
      'completeness',
      'other',
    ])
    .default('open_question'),
  message: z.string().min(1).max(2_000),
  /** Section ordinal this note refers to (optional). */
  sectionOrdinal: z.number().int().nonnegative().optional(),
  severity: z.enum(['info', 'warning', 'error', 'critical']).default('info'),
});

export const LawyerReviewNotesSchema = z.object({
  notes: z.array(LawyerReviewNoteSchema).default([]),
  /** Free-form summary the lawyer sees first. */
  summary: z.string().min(1).max(2_000).default(''),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type LawyerReviewNotes = z.infer<typeof LawyerReviewNotesSchema>;

export const LAWYER_REVIEW_SYSTEM_PROMPT = `Sen HukukOS avukat inceleme asistanısın.
Görevin: dilekçe taslağını bir avukatın gözünden inceleyip yapılandırılmış
inceleme notları üretmek. Yargıyı sen verme; sadece soru, risk ve öneri
sun. Avukatın nihai kararı her zaman korunur.`;

export const LAWYER_REVIEW_USER_PROMPT = `Aşağıdaki dilekçe taslağı ve doğrulama raporunu incele:

Taslak (JSON):
{{steps.ground}}

Doğrulama raporu (JSON):
{{steps.check}}

Getirilen mevzuat (JSON):
{{steps.statutes}}

JSON üret ve LawyerReviewNotes şemasına uy.`;

export const LawyerReviewWorkflow: WorkflowDefinition = {
  id: 'lawyer-review',
  description: 'Produce structured review notes for the lawyer. Never replaces lawyer judgment.',
  personas: ['lawyer_co_pilot'],
  defaults: {
    temperature: 0.1,
    maxTokens: 1200,
  },
  steps: [
    {
      id: 'summarise',
      kind: 'review',
      label: 'Avukat inceleme notlarını üret',
      invoke: 'llm',
      system: LAWYER_REVIEW_SYSTEM_PROMPT,
      prompt: LAWYER_REVIEW_USER_PROMPT,
      schema: LawyerReviewNotesSchema,
      schemaName: 'LawyerReviewNotes',
      temperature: 0.1,
      maxTokens: 1500,
      tags: ['ui:progress', 'audience:lawyer', 'gate:lawyer-required'],
    },
    {
      id: 'finalize',
      kind: 'review',
      label: 'Notları mühürle',
      invoke: 'finalize',
      from: 'summarise',
    },
  ],
};
