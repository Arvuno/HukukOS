/**
 * LegalValidationAgent — sanity-check the draft.
 *
 * Steps:
 *  1. `check`    — LLM call that scans the draft for unsupported claims,
 *                  missing facts, conflicting authority, and risky wording.
 *  2. `finalize` — Stores the validation report.
 *
 * Personas: `source_validator`, `lawyer_co_pilot`, `precedent_analyst`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const ValidationIssueSchema = z.object({
  severity: z.enum(['info', 'warning', 'error', 'critical']).default('warning'),
  category: z
    .enum([
      'unsupported_claim',
      'missing_fact',
      'conflicting_authority',
      'risky_wording',
      'citation_grounding',
      'tone',
      'completeness',
      'other',
    ])
    .default('other'),
  message: z.string().min(1).max(2_000),
  /** Optional pointer to the offending section ordinal. */
  sectionOrdinal: z.number().int().nonnegative().optional(),
  /** Suggested mitigation. */
  mitigation: z.string().max(2_000).optional(),
});

export const ValidationReportSchema = z.object({
  issues: z.array(ValidationIssueSchema).default([]),
  /** True if the draft may proceed to a lawyer review without changes. */
  isSafeToShip: z.boolean().default(false),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type ValidationReport = z.infer<typeof ValidationReportSchema>;

export const VALIDATION_SYSTEM_PROMPT = `Sen HukukOS doğrulama asistanısın.
Görevin: bir dilekçe taslağını dört açıdan incelemek:
(1) Dayanağı olmayan iddialar (unsupported_claim).
(2) Eksik olay bilgisi (missing_fact).
(3) Çelişen içtihat/mevzuat (conflicting_authority).
(4) Riskli ifadeler (risky_wording).
Sadece taslakta ve getirilen kaynaklarda gördüğün şeyleri raporla. Yorum katma.
isSafeToShip alanını, kritik/hata düzeyinde sorun yoksa true yap.`;

export const VALIDATION_USER_PROMPT = `Aşağıdaki dilekçe taslağını doğrula:

Taslak (JSON):
{{steps.ground}}

Getirilen mevzuat (JSON):
{{steps.statutes}}

Intake (yapılandırılmış):
{{steps.extract}}

JSON üret ve ValidationReport şemasına uy.`;

export const LegalValidationWorkflow: WorkflowDefinition = {
  id: 'validate',
  description: 'Validate the draft for unsupported claims, missing facts, conflicting authority, and risky wording.',
  personas: ['source_validator', 'lawyer_co_pilot', 'precedent_analyst', 'petition_drafter'],
  defaults: {
    temperature: 0.1,
    maxTokens: 1000,
  },
  steps: [
    {
      id: 'check',
      kind: 'validate',
      label: 'Taslağı doğrula',
      invoke: 'llm',
      system: VALIDATION_SYSTEM_PROMPT,
      prompt: VALIDATION_USER_PROMPT,
      schema: ValidationReportSchema,
      schemaName: 'ValidationReport',
      temperature: 0.1,
      maxTokens: 1500,
      tags: ['ui:progress', 'audience:lawyer'],
    },
    {
      id: 'finalize',
      kind: 'validate',
      label: 'Doğrulama raporunu mühürle',
      invoke: 'finalize',
      from: 'check',
    },
  ],
};
