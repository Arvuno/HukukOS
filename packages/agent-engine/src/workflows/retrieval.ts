/**
 * RetrievalAgent — call the RAG pipeline to gather legislation and
 * precedent candidates for the matter.
 *
 * Steps:
 *  1. `statutes` — Tool call: hybrid retrieve from the legal-sources
 *                  registry for statute / article candidates.
 *  2. `precedents`— Tool call: hybrid retrieve for case decisions.
 *  3. `finalize` — Stores the merged candidate set.
 *
 * Personas: `legal_researcher`, `lawyer_co_pilot`, `precedent_analyst`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const RetrievalCandidatesSchema = z.object({
  statutes: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        quote: z.string(),
        url: z.string().optional(),
        score: z.number().min(0).max(1),
      }),
    )
    .default([]),
  precedents: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        quote: z.string().optional(),
        url: z.string().optional(),
        score: z.number().min(0).max(1),
      }),
    )
    .default([]),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type RetrievalCandidates = z.infer<typeof RetrievalCandidatesSchema>;

export const RetrievalWorkflow: WorkflowDefinition = {
  id: 'retrieval',
  description: 'Retrieve legislation and precedent candidates for the matter.',
  personas: ['legal_researcher', 'lawyer_co_pilot', 'precedent_analyst', 'source_validator'],
  defaults: {
    maxPassages: 5,
  },
  steps: [
    {
      id: 'statutes',
      kind: 'retrieve',
      label: 'Mevzuat adaylarını getir',
      invoke: 'tool',
      tool: 'rag-retrieve',
      input: {
        query:
          '{{input.rawInput}} {{steps.extract.facts.0.summary}}',
        kinds: ['statute'],
        limit: '{{config.maxPassages}}',
      },
      tags: ['ui:progress', 'audience:lawyer'],
    },
    {
      id: 'precedents',
      kind: 'retrieve',
      label: 'İçtihat adaylarını getir',
      invoke: 'tool',
      tool: 'rag-retrieve',
      input: {
        query:
          '{{input.rawInput}} {{steps.extract.facts.0.summary}}',
        kinds: ['precedent'],
        limit: '{{config.maxPassages}}',
      },
      tags: ['ui:progress', 'audience:lawyer'],
    },
    {
      id: 'finalize',
      kind: 'retrieve',
      label: 'Aday kümesini mühürle',
      invoke: 'finalize',
      from: 'statutes',
    },
  ],
};
