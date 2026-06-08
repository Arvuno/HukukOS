/**
 * PrecedentAnalysisAgent — search, group, compare, and explain precedents
 * for a matter, with anti-overstatement enforcement.
 *
 * Steps:
 *  1. search   — Tool call: hybrid retrieve (kind=precedent) from the RAG pipeline.
 *  2. group    — Tool call: group-by-chamber-and-topic (deterministic).
 *  3. compare  — Tool call: compare-to-matter (deterministic Jaccard overlap).
 *  4. explain  — LLM call: per-precedent cautious narrative.
 *  5. validate — Post-process: validateNarrative (anti-overstatement gate).
 *  6. finalize — Assemble PrecedentAnalysis output.
 *
 * Personas: `lawyer_co_pilot`, `precedent_analyst`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';
import { CONFIDENCE_FLAGS } from '@hukukos/rag';

export const PrecedentExplanationSchema = z.object({
  perPrecedent: z
    .array(
      z.object({
        id: z.string(),
        narrative: z.string().min(1).max(500),
      }),
    )
    .default([]),
});
export type PrecedentExplanation = z.infer<typeof PrecedentExplanationSchema>;

export const AnalyzedPrecedentSchema = z.object({
  id: z.string(),
  court: z.string(),
  chamber: z.string().optional(),
  decisionNumber: z.string(),
  caseNumber: z.string().optional(),
  decisionDate: z.string(),
  title: z.string(),
  topic: z.string(),
  summary: z.string(),
  matchedFacts: z.array(
    z.object({
      text: z.string(),
      source: z.enum(['matter', 'precedent']),
      overlapScore: z.number().min(0).max(1),
    }),
  ),
  differences: z.array(
    z.object({
      text: z.string(),
      source: z.enum(['matter', 'precedent']),
      overlapScore: z.number().min(0).max(1),
    }),
  ),
  relevanceScore: z.number().min(0).max(1),
  relevanceBreakdown: z.object({
    relevance: z.number(),
    authority: z.number(),
    freshness: z.number(),
    overlap: z.number(),
  }),
  cautionFlags: z.array(z.enum(CONFIDENCE_FLAGS)),
  narrativeExplanation: z.string().max(500),
  sourceUrl: z.string().url().optional(),
});

export const PrecedentAnalysisSchema = z.object({
  precedents: z.array(AnalyzedPrecedentSchema),
  grouped: z.object({
    byChamber: z.record(z.string(), z.array(z.string())),
    byTopic: z.record(z.string(), z.array(z.string())),
  }),
  agentConfidence: z.number().min(0).max(1),
  caveats: z.array(z.string()).default([]),
});
export type PrecedentAnalysis = z.infer<typeof PrecedentAnalysisSchema>;

export const PRECEDENT_EXPLAIN_SYSTEM_PROMPT = `Sen HukukOS içtihat analiz asistanısın. Görevin: belirli bir Yargıtay
kararının, bir hukuk işine ne ölçüde uygulanabilir olduğunu TARAFSIZ ve
ÖLÇÜLÜ biçimde açıklamak.

Kurallar:
- Eşleşen olay sayısı 0 ise "doğrudan olay örtüşmesi yoktur" de.
- relevanceScore 0.30'un altındaysa "sınırlı ilgi" de.
- "kesin uygulanır", "emsal teşkil eder", "doğrudan uygulanabilir" gibi
  iddialarda BULUNMA.
- Her açıklama en fazla 2 cümle, max 500 karakter.
- Emin olmadığın konuda "netleştirilmesi gerekir" ifadesini kullan.
- Sadece sağlanan karar metnine dayan; dış bilgi ekleme.`;

export const PRECEDENT_EXPLAIN_USER_PROMPT = `Aşağıdaki Yargıtay kararı özetini, hukuk işinin olaylarıyla karşılaştır.
"Yargıtay kararı" alanı zaten retrieval pipeline'ından gelen matchedText
özetidir. Sana ek bilgi verilmediyse dış bilgi ekleme.

Karar (id, summary, relevanceScore, cautionFlags):
{{input.precedentsForExplain}}

JSON üret — şu şemaya uy:
{ "perPrecedent": [{ "id": string, "narrative": string }] }`;

export const PrecedentAnalysisWorkflow: WorkflowDefinition = {
  id: 'precedent-analysis',
  description: 'Search, group, compare, and explain Yargıtay precedents for a matter.',
  personas: ['lawyer_co_pilot', 'precedent_analyst'],
  defaults: { temperature: 0.1, maxTokens: 1500 },
  steps: [
    {
      id: 'search',
      kind: 'retrieve',
      label: 'Yargıtay içtihat adaylarını getir',
      invoke: 'tool',
      tool: 'rag-retrieve',
      input: {
        query: '{{input.queryOrMatter}}',
        kinds: ['precedent'],
        court: 'Yargıtay',
        chamber: '{{input.chamber}}',
        dateFrom: '{{input.dateFrom}}',
        dateTo: '{{input.dateTo}}',
        limit: '{{input.limit}}',
      },
      tags: ['audience:lawyer', 'ui:progress'],
    },
    {
      id: 'group',
      kind: 'review',
      label: 'İçtihatları daire ve konuya göre grupla',
      invoke: 'tool',
      tool: 'group-precedents',
      input: { rows: '{{steps.search.results}}' },
      tags: ['audience:lawyer'],
    },
    {
      id: 'compare',
      kind: 'review',
      label: 'Her içtihadı iş olaylarıyla karşılaştır',
      invoke: 'tool',
      tool: 'compare-to-matter',
      input: {
        precedents: '{{steps.search.results}}',
        matter: '{{input.matter}}',
      },
      tags: ['audience:lawyer'],
    },
    {
      id: 'explain',
      kind: 'review',
      label: 'Avukat için kısa açıklama üret',
      invoke: 'llm',
      system: PRECEDENT_EXPLAIN_SYSTEM_PROMPT,
      prompt: PRECEDENT_EXPLAIN_USER_PROMPT,
      schema: PrecedentExplanationSchema,
      schemaName: 'PrecedentExplanation',
      temperature: 0.1,
      maxTokens: 1500,
      tags: ['audience:lawyer', 'gate:lawyer-required'],
    },
    {
      id: 'validate',
      kind: 'review',
      label: 'Açıklamayı doğrula (anti-overstatement)',
      invoke: 'finalize',
      from: 'explain',
      postProcess: 'validate-narrative',
    },
    {
      id: 'finalize',
      kind: 'review',
      label: 'Sonucu mühürle',
      invoke: 'finalize',
      from: 'validate',
    },
  ],
};
