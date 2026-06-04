/**
 * ExportAgent — materialise the final draft into a document output.
 *
 * Steps:
 *  1. `materialise` — Tool call that produces the output document metadata
 *                      (in this build: in-memory; production: object-storage).
 *  2. `finalize`     — Stores the export record.
 *
 * Personas: `petition_drafter`, `lawyer_co_pilot`.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

export const ExportRecordSchema = z.object({
  outputId: z.string(),
  format: z.enum(['docx', 'pdf', 'plain_text', 'markdown', 'html', 'json']).default('markdown'),
  title: z.string().min(1).max(256),
  bytes: z.number().int().nonnegative().default(0),
  /** Inline body for the markdown / plain_text formats; opaque for binary formats. */
  inline: z.string().optional(),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});
export type ExportRecord = z.infer<typeof ExportRecordSchema>;

export const ExportWorkflow: WorkflowDefinition = {
  id: 'export',
  description: 'Materialise the draft into an output document record.',
  personas: ['petition_drafter', 'lawyer_co_pilot'],
  defaults: {
    format: 'markdown',
  },
  steps: [
    {
      id: 'materialise',
      kind: 'export',
      label: 'Belgeyi üret',
      invoke: 'tool',
      tool: 'export-document',
      input: {
        draft: '{{steps.ground}}',
        format: '{{config.format}}',
      },
      tags: ['ui:progress', 'audience:lawyer', 'isDraft:true'],
    },
    {
      id: 'finalize',
      kind: 'export',
      label: 'Export kaydını mühürle',
      invoke: 'finalize',
      from: 'materialise',
    },
  ],
};
