/**
 * IssueClassifierAgent — classify the matter's legal domain and workflow
 * type, and surface candidate authorities.
 *
 * Steps:
 *  1. `classify` — LLM call returning domain + issue codes + workflow type.
 *  2. `route`    — Tool call that suggests possible authorities (routing).
 *  3. `finalize` — Stores the classification.
 *
 * Personas: `citizen_assistant`, `lawyer_co_pilot`, `legal_researcher`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const KNOWN_DOMAIN_VALUES = [
  'consumer_law',
  'kvkk_data_protection',
  'commercial_electronic_communication',
  'landlord_tenant',
  'labor_law',
  'administrative_complaint',
  'criminal_complaint',
  'banking_complaint',
  'general_petition',
  'family_law',
  'inheritance_law',
  'tax_law',
  'traffic_administrative',
  'intellectual_property',
  'cybercrime',
  'other',
] as const;

export const IssueClassificationSchema = z.object({
  primaryDomain: z.enum(KNOWN_DOMAIN_VALUES),
  secondaryDomains: z.array(z.enum(KNOWN_DOMAIN_VALUES)).default([]),
  issues: z
    .array(
      z.object({
        code: z.string().min(1).max(64),
        title: z.string().min(1).max(256),
        description: z.string().max(2_000).optional(),
        agentConfidence: z.number().min(0).max(1).default(0.5),
      }),
    )
    .default([]),
  workflowType: z
    .enum([
      'cimer_complaint',
      'kvkk_application',
      'consumer_arbitration_application',
      'bank_complaint',
      'cease_and_desist_notice',
      'prosecutor_complaint',
      'administrative_objection',
      'court_petition_draft',
      'uyap_ready_draft',
      'btk_iys_complaint',
      'trade_ministry_complaint',
      'employment_complaint',
      'rental_dispute_notice',
      'unspecified',
      'other',
    ])
    .default('unspecified'),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type IssueClassification = z.infer<typeof IssueClassificationSchema>;

export const AuthoritySuggestionsSchema = z.object({
  candidates: z
    .array(
      z.object({
        authority: z
          .enum([
            'CIMER',
            'KVKK_AUTHORITY',
            'TRADE_MINISTRY',
            'CONSUMER_ARBITRATION_COMMITTEE',
            'PROSECUTOR_OFFICE',
            'CIVIL_COURT',
            'ADMINISTRATIVE_COURT',
            'BANK_INTERNAL_COMPLAINT',
            'BTK',
            'EMPLOYMENT_AGENCY',
            'TAX_OFFICE',
            'LANDLORD_DIRECT',
            'OPPOSING_PARTY_DIRECT',
            'OTHER',
          ])
          .default('OTHER'),
        rationale: z.string().min(1).max(1_000),
        confidence: z.number().min(0).max(1).default(0.5),
        channel: z
          .enum(['online_portal', 'uyap', 'postal_mail', 'notary', 'email', 'in_person', 'phone', 'other'])
          .default('online_portal'),
      }),
    )
    .default([]),
});
export type AuthoritySuggestions = z.infer<typeof AuthoritySuggestionsSchema>;

export const CLASSIFY_SYSTEM_PROMPT = `Sen HukukOS sınıflandırma asistanısın.
Görevin: eldeki olay özetine bakarak (1) ana hukuk alanını, (2) olası hukuki mesele kodlarını,
(3) iş akışı türünü ve (4) başvurulabilecek kurumları belirlemek.
Emin olmadığın alanlarda agentConfidence'ı düşük tut. Yorum katma; sadece metne dayalı sınıflandır.`;

export const CLASSIFY_USER_PROMPT = `Aşağıdaki olay özetine göre sınıflandırma üret:

Olay özeti (LLM tarafından intake sonrası üretilmiş yapılandırılmış bilgi):
{{steps.extract}}

Sadece JSON döndür ve IssueClassification şemasına uy.`;

export const IssueClassifierWorkflow: WorkflowDefinition = {
  id: 'classify',
  description: 'Classify legal domain, issues, workflow type, and candidate authorities.',
  personas: ['citizen_assistant', 'lawyer_co_pilot', 'legal_researcher'],
  defaults: {
    temperature: 0.1,
    maxTokens: 800,
  },
  steps: [
    {
      id: 'classify',
      kind: 'classify',
      label: 'Hukuk alanını ve meseleleri sınıflandır',
      invoke: 'llm',
      system: CLASSIFY_SYSTEM_PROMPT,
      prompt: CLASSIFY_USER_PROMPT,
      schema: IssueClassificationSchema,
      schemaName: 'IssueClassification',
      temperature: 0.1,
      maxTokens: 1000,
      tags: ['ui:progress', 'audience:user'],
    },
    {
      id: 'route',
      kind: 'classify',
      label: 'Başvuru kurumlarını öner',
      invoke: 'tool',
      tool: 'suggest-authorities',
      input: { classification: '{{steps.classify}}' },
      tags: ['ui:progress', 'audience:user'],
    },
    {
      id: 'finalize',
      kind: 'classify',
      label: 'Sınıflandırma çıktısını mühürle',
      invoke: 'finalize',
      from: 'classify',
    },
  ],
};
