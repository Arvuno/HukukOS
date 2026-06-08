/**
 * ResearchMemoAgent — produce a structured legal research memo from the
 * precedents attached to a matter.
 *
 * Steps:
 *  1. gather          — Tool call: read matter_precedents + precedent rows.
 *  2. draft-sections  — LLM call: fill the memo template (6 sections).
 *  3. finalize        — Assemble the ResearchMemo output.
 *
 * Personas: `lawyer_co_pilot`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const ResearchMemoSectionSchema = z.object({
  title: z.enum([
    'Olay Özeti',
    'Hukuki Sorun',
    'Uygulanacak İçtihatlar',
    'Karşıt Görüşler',
    'Eksik Bilgi / Netleştirilmesi Gerekenler',
    'Sonuç ve Öneri',
  ]),
  body: z.string().min(1).max(8_000),
  citedPrecedentIds: z.array(z.string()).default([]),
});

export const ResearchMemoSchema = z.object({
  title: z.string().min(1).max(500),
  sections: z.array(ResearchMemoSectionSchema).min(1).max(6),
  generatedAt: z.string(),
  agentConfidence: z.number().min(0).max(1),
});
export type ResearchMemo = z.infer<typeof ResearchMemoSchema>;

export const RESEARCH_MEMO_SYSTEM_PROMPT = `Sen HukukOS hukuk araştırma asistanısın. Görevin: bir hukuk işine
bağlı Yargıtay kararlarından yola çıkarak, avukatın kullanabileceği
yapılandırılmış bir araştırma notu üretmek.

Kurallar:
- 6 sabit bölümü de doldur: Olay Özeti, Hukuki Sorun, Uygulanacak
  İçtihatlar, Karşıt Görüşler, Eksik Bilgi, Sonuç ve Öneri.
- Her içtihat referansını ilgili bölümde citedPrecedentIds alanında
  belirt — asla karar numarası uydurma.
- "kesin uygulanır", "emsal teşkil eder" gibi ifadeler KULLANMA.
- Emin olmadığın konularda "netleştirilmesi gerekir" ifadesini kullan.
- Yalnızca sağlanan karar metinlerine dayan; dış bilgi ekleme.`;

export const RESEARCH_MEMO_USER_PROMPT = `Aşağıdaki Yargıtay kararlarına ve iş özetine dayanarak yapılandırılmış
araştırma notu üret.

İş özeti:
{{input.matterSummary}}

Ekli içtihatlar (id, başlık, daire, karar tarihi, özet):
{{steps.gather}}

JSON üret — ResearchMemo şemasına uy.`;

export const ResearchMemoWorkflow: WorkflowDefinition = {
  id: 'research-memo',
  description: 'Generate a structured legal research memo from attached Yargıtay precedents.',
  personas: ['lawyer_co_pilot'],
  defaults: { temperature: 0.1, maxTokens: 4000 },
  steps: [
    {
      id: 'gather',
      kind: 'retrieve',
      label: 'İşe bağlı içtihatları topla',
      invoke: 'tool',
      tool: 'gather-attached-precedents',
      input: { matterId: '{{input.matterId}}' },
      tags: ['audience:lawyer', 'ui:progress'],
    },
    {
      id: 'draft-sections',
      kind: 'draft',
      label: 'Araştırma notu bölümlerini üret',
      invoke: 'llm',
      system: RESEARCH_MEMO_SYSTEM_PROMPT,
      prompt: RESEARCH_MEMO_USER_PROMPT,
      schema: ResearchMemoSchema,
      schemaName: 'ResearchMemo',
      temperature: 0.1,
      maxTokens: 4000,
      tags: ['audience:lawyer', 'gate:lawyer-required'],
    },
    {
      id: 'finalize',
      kind: 'review',
      label: 'Notu mühürle',
      invoke: 'finalize',
      from: 'draft-sections',
    },
  ],
};
