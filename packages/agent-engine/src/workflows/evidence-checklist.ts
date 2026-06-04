/**
 * EvidenceChecklistAgent — produce a prioritised evidence checklist.
 *
 * Steps:
 *  1. `plan`     — LLM call producing a checklist of evidence items the
 *                  user should gather. Output is sorted by priority.
 *  2. `finalize` — Stores the checklist.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const EvidenceChecklistItemSchema = z.object({
  category: z
    .enum([
      'document',
      'communication',
      'transaction_record',
      'identification',
      'witness',
      'physical_evidence',
      'expert_report',
      'other',
    ])
    .default('document'),
  label: z.string().min(1).max(256),
  description: z.string().max(2_000).optional(),
  /** Lower number = higher priority. */
  priority: z.number().int().min(0).max(100).default(50),
  required: z.boolean().default(false),
  rationale: z.string().max(1_000).optional(),
});

export const EvidenceChecklistSchema = z.object({
  items: z.array(EvidenceChecklistItemSchema).default([]),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type EvidenceChecklist = z.infer<typeof EvidenceChecklistSchema>;

export const EVIDENCE_CHECKLIST_SYSTEM_PROMPT = `Sen HukukOS delil kontrol asistanısın.
Görevin: eldeki olay özetine göre başvurucunun toplaması gereken delilleri
kategorize etmek, önceliklendirmek (priority; düşük = acil) ve her bir delil
için neden gerekli olduğunu açıklamak.
Listeyi yalnızca metne dayandır; uydurma delil önerme.`;

export const EVIDENCE_CHECKLIST_USER_PROMPT = `Aşağıdaki olay özeti ve sınıflandırmaya göre delil kontrol listesi üret:

Intake (yapılandırılmış):
{{steps.extract}}

Sınıflandırma:
{{steps.classify}}

JSON üret ve EvidenceChecklist şemasına uy.`;

export const EvidenceChecklistWorkflow: WorkflowDefinition = {
  id: 'evidence-checklist',
  description: 'Produce a prioritised evidence checklist for the matter.',
  personas: ['citizen_assistant', 'lawyer_co_pilot'],
  defaults: {
    temperature: 0.1,
    maxTokens: 800,
  },
  steps: [
    {
      id: 'plan',
      kind: 'evidence_check',
      label: 'Delil kontrol listesini oluştur',
      invoke: 'llm',
      system: EVIDENCE_CHECKLIST_SYSTEM_PROMPT,
      prompt: EVIDENCE_CHECKLIST_USER_PROMPT,
      schema: EvidenceChecklistSchema,
      schemaName: 'EvidenceChecklist',
      temperature: 0.1,
      maxTokens: 1200,
      tags: ['ui:progress', 'audience:user'],
    },
    {
      id: 'finalize',
      kind: 'evidence_check',
      label: 'Listeyi mühürle',
      invoke: 'finalize',
      from: 'plan',
    },
  ],
};
