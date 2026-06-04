/**
 * PetitionDraftAgent — produce structured petition sections using a
 * template and attach citations where the retrieved corpus supports them.
 *
 * Steps:
 *  1. `skeleton`  — Pick a template and render its body placeholders.
 *  2. `ground`    — LLM call that grounds each claim in retrieved passages.
 *  3. `finalize`  — Stores the draft.
 *
 * Personas: `petition_drafter`, `lawyer_co_pilot`. Lawyers control whether
 * a draft is allowed to be emitted at all — the workflow's personas
 * restriction is the gate.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const PetitionSectionDraftSchema = z.object({
  id: z.string(),
  type: z
    .enum([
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
    ])
    .default('custom'),
  title: z.string().min(1).max(256),
  body: z.string().min(1).max(20_000),
  ordinal: z.number().int().nonnegative(),
  refersToFactIds: z.array(z.string()).default([]),
  refersToClaimIds: z.array(z.string()).default([]),
  refersToLegalSourceIds: z.array(z.string()).default([]),
  refersToPrecedentIds: z.array(z.string()).default([]),
  refersToEvidenceIds: z.array(z.string()).default([]),
  required: z.boolean().default(true),
  /** True if the section contains a citation that the model invented. */
  unsupportedClaims: z.array(z.string()).default([]),
});

export const PetitionDraftSchema = z.object({
  templateId: z.string(),
  sections: z.array(PetitionSectionDraftSchema).min(1),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type PetitionDraft = z.infer<typeof PetitionDraftSchema>;

export const PETITION_DRAFT_SYSTEM_PROMPT = `Sen HukukOS dilekçe taslağı yazarısın.
Görevin: eldeki olay bilgisi ve getirilen mevzuat/ictihatlara dayanarak,
seçilen şablona uygun bir dilekçe taslağı üretmek.
- Her iddiayı yalnızca getirilen kaynaklara dayandır; uydurma atıf yapma.
- Dayanağı olmayan iddiaları "unsupportedClaims" listesine ekle.
- Bölüm başlıklarını tam olarak yaz ("OLAYLAR", "HUKUKİ DAYANAKLAR" vb.).
- Taslak hiçbir zaman kesin hukuki tavsiye değildir; bu sınırı koru.`;

export const PETITION_DRAFT_USER_PROMPT = `Aşağıdaki yapılandırılmış bilgi ve kaynaklara dayanarak dilekçe taslağı üret:

Intake:
{{steps.extract}}

Sınıflandırma:
{{steps.classify}}

Getirilen mevzuat (JSON):
{{steps.statutes}}

İstenen format: JSON (PetitionDraft şeması).`;

export const PetitionDraftWorkflow: WorkflowDefinition = {
  id: 'petition-draft',
  description: 'Produce a structured petition draft from a template, grounded in retrieved sources.',
  personas: ['petition_drafter', 'lawyer_co_pilot'],
  defaults: {
    temperature: 0.2,
    maxTokens: 1500,
  },
  steps: [
    {
      id: 'skeleton',
      kind: 'draft',
      label: 'Şablonu seç ve iskeleti kur',
      invoke: 'tool',
      tool: 'pick-template',
      input: { domain: '{{steps.classify.primaryDomain}}' },
      tags: ['ui:progress', 'audience:lawyer'],
    },
    {
      id: 'ground',
      kind: 'draft',
      label: 'Dilekçe taslağını yaz ve kaynaklara dayandır',
      invoke: 'llm',
      system: PETITION_DRAFT_SYSTEM_PROMPT,
      prompt: PETITION_DRAFT_USER_PROMPT,
      schema: PetitionDraftSchema,
      schemaName: 'PetitionDraft',
      temperature: 0.2,
      maxTokens: 2000,
      retries: 2,
      tags: ['ui:progress', 'audience:lawyer', 'isDraft:true'],
    },
    {
      id: 'finalize',
      kind: 'draft',
      label: 'Taslağı mühürle',
      invoke: 'finalize',
      from: 'ground',
    },
  ],
};
