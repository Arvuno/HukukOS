/**
 * IntakeAgent — convert a raw user story into a structured Legal DSL draft.
 *
 * Steps:
 *  1. `extract`  — LLM call that returns facts, parties, dates, evidence,
 *                  and the user's desired outcome. Output is validated
 *                  against a Zod schema (z.IntakeExtraction).
 *  2. `missing`  — Tool call (rule-based) that lists missing fields the
 *                  user must supply before the matter can be classified.
 *  3. `finalize` — Stores the extraction result under the run output.
 *
 * Personas: `citizen_assistant`, `lawyer_co_pilot`, `legal_researcher`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const IntakeExtractionSchema = z.object({
  facts: z
    .array(
      z.object({
        kind: z
          .enum(['event', 'communication', 'transaction', 'document_received', 'document_sent', 'observation', 'damage', 'other'])
          .default('event'),
        summary: z.string().min(1).max(256),
        narrative: z.string().min(1).max(2_000),
        occurredAt: z.string().optional(),
        location: z.string().max(512).optional(),
        asserted: z.boolean().default(true),
        agentConfidence: z.number().min(0).max(1).default(0.5),
      }),
    )
    .default([]),
  parties: z
    .array(
      z.object({
        role: z
          .enum(['claimant', 'respondent', 'co_claimant', 'co_respondent', 'witness', 'third_party', 'other'])
          .default('respondent'),
        kind: z.enum(['natural_person', 'legal_entity', 'public_authority', 'unknown']).default('unknown'),
        displayName: z.string().min(1).max(128),
        isSelf: z.boolean().default(false),
        notes: z.string().max(2_000).optional(),
      }),
    )
    .default([]),
  evidence: z
    .array(
      z.object({
        type: z
          .enum(['screenshot', 'call_log', 'sms', 'email', 'contract', 'invoice', 'identity_document', 'bank_record', 'other'])
          .default('other'),
        label: z.string().min(1).max(128),
        description: z.string().max(2_000).optional(),
        agentConfidence: z.number().min(0).max(1).default(0.5),
      }),
    )
    .default([]),
  desiredOutcome: z.string().max(2_000).optional(),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type IntakeExtraction = z.infer<typeof IntakeExtractionSchema>;

export const MissingFieldsReportSchema = z.object({
  questions: z
    .array(
      z.object({
        kind: z
          .enum(['short_text', 'long_text', 'date', 'yes_no', 'amount', 'single_choice', 'file_upload', 'other'])
          .default('short_text'),
        prompt: z.string().min(1).max(256),
        rationale: z.string().max(1_000).optional(),
        required: z.boolean().default(true),
        ordinal: z.number().int().nonnegative().optional(),
      }),
    )
    .default([]),
});
export type MissingFieldsReport = z.infer<typeof MissingFieldsReportSchema>;

export const INTAKE_SYSTEM_PROMPT = `Sen HukukOS için çalışan bir hukuk asistanısın.
Görevin: vatandaşın serbest metinle anlattığı olayı yapılandırılmış Legal DSL öğelerine ayırmak.
- Olay bilgisini "facts" listesine, kronolojik sırayla yaz.
- Tarafları "parties" altında topla; başvurucuyu isSelf: true olarak işaretle.
- Eldeki delilleri "evidence" altında etiketle; her biri için kısa bir label ve (varsa) tür belirt.
- Kullanıcının talep ettiği sonucu "desiredOutcome"a olduğu gibi yaz.
- Emin olmadığın alanlarda agentConfidence'ı düşük tut.
- Yorum katma; sadece metinde geçen bilgileri yapılandır.`;

export const INTAKE_USER_PROMPT = `Aşağıdaki vatandaş anlatımını Legal DSL alanlarına ayır:

"""
{{input.rawInput}}
"""

İstenen sonuç (kullanıcının kendi cümleleriyle, opsiyonel):
{{input.desiredOutcome}}

Sadece JSON üret. Yukarıdaki IntakeExtraction şemasına uy.`;

export const IntakeWorkflow: WorkflowDefinition = {
  id: 'intake',
  description: 'Convert a raw user story into a structured Legal DSL draft.',
  personas: ['citizen_assistant', 'lawyer_co_pilot', 'legal_researcher'],
  domains: undefined,
  defaults: {
    temperature: 0.1,
    maxTokens: 1024,
  },
  steps: [
    {
      id: 'extract',
      kind: 'intake',
      label: 'Hikâyeyi yapılandır',
      invoke: 'llm',
      system: INTAKE_SYSTEM_PROMPT,
      prompt: INTAKE_USER_PROMPT,
      schema: IntakeExtractionSchema,
      schemaName: 'IntakeExtraction',
      temperature: 0.1,
      maxTokens: 1500,
      tags: ['ui:progress', 'audience:user'],
    },
    {
      id: 'missing',
      kind: 'clarify',
      label: 'Eksik bilgileri tespit et',
      invoke: 'tool',
      tool: 'detect-missing-fields',
      input: { extraction: '{{steps.extract}}' },
      tags: ['ui:progress', 'audience:user'],
    },
    {
      id: 'finalize',
      kind: 'intake',
      label: 'Intake çıktısını mühürle',
      invoke: 'finalize',
      from: 'extract',
    },
  ],
};
