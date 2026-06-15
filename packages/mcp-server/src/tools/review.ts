/**
 * Review tools — `hukukos_generate_evidence_checklist`,
 * `hukukos_lawyer_review_notes`.
 *
 * Both trigger agent runs and return a structured result. The
 * `lawyer_review_notes` tool is intended for human-in-the-loop
 * review: it accepts a `notes` argument and a `decision` (one of
 * `approve`, `request_changes`, `escalate`) and writes a structured
 * audit event on the matter.
 */
import { z } from 'zod';
import { ok, type McpResult } from '../result.js';
import { zodToInputSchema } from './registry.js';
import type { ToolDefinition } from './registry.js';

const PersonaEnum = z.enum(['citizen', 'lawyer', 'judge', 'researcher']);

export const GenerateEvidenceChecklistInput = z.object({
  matterId: z.string().uuid().describe('Matter id.'),
  persona: PersonaEnum.default('lawyer'),
  scope: z
    .enum(['intake', 'full'])
    .default('intake')
    .describe('"intake" only lists evidence needed to file; "full" lists everything to litigate.'),
  wait: z.boolean().default(true),
});

export const LawyerReviewNotesInput = z.object({
  matterId: z.string().uuid().describe('Matter id.'),
  documentId: z.string().uuid().optional().describe('Optional: the document under review.'),
  decision: z
    .enum(['approve', 'request_changes', 'escalate', 'note'])
    .default('note')
    .describe('The lawyer\'s decision.'),
  notes: z.string().min(1).max(20_000).describe('Free-form lawyer notes.'),
  blockingIssues: z.array(z.string()).default([]).describe('Optional list of blocking issues.'),
});

export function makeGenerateEvidenceChecklistTool(): ToolDefinition {
  return {
    name: 'hukukos_generate_evidence_checklist',
    description:
      'Generate a structured evidence checklist for a matter. Each item is `{ id, title, ' +
      'kind, required, sourceHint, reason }`. Use this after classification to drive the ' +
      'citizen-side data-collection UI.',
    inputSchema: GenerateEvidenceChecklistInput,
    inputSchemaJson: () => zodToInputSchema(GenerateEvidenceChecklistInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const started = await client.startAgentRun(args.matterId, {
        persona: args.persona,
        workflow: 'evidence_checklist',
        input: { scope: args.scope },
      });
      let run = started;
      let stillRunning = false;
      if (args.wait) {
        const start = Date.now();
        while (Date.now() - start < 10_000) {
          await new Promise((r) => setTimeout(r, 500));
          run = await client.getAgentRun(started.id);
          if (run.status === 'completed' || run.status === 'failed' || run.status === 'cancelled') break;
        }
        if (run.status !== 'completed' && run.status !== 'failed' && run.status !== 'cancelled') {
          stillRunning = true;
        }
      }
      const warnings: string[] = [...((run.warnings as string[] | undefined) ?? [])];
      if (stillRunning) warnings.push('Evidence checklist run is still in progress; re-call to get the final state.');
      return ok(
        {
          matterId: args.matterId,
          runId: run.id,
          runStatus: run.status,
          scope: args.scope,
          output: run.outputSnapshot ?? null,
        },
        {
          confidence: run.confidence ?? 0.5,
          warnings,
          meta: { tool: 'hukukos_generate_evidence_checklist', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

export function makeLawyerReviewNotesTool(): ToolDefinition {
  return {
    name: 'hukukos_lawyer_review_notes',
    description:
      'Record a lawyer\'s review decision and notes against a matter (optionally scoped to ' +
      'a document). The notes are written to the matter\'s event log and (when ' +
      '`decision="approve"` or `decision="request_changes"`) the matter\'s status is ' +
      'transitioned. This is a human-in-the-loop tool — confidence is 1.0 because the ' +
      'content is user-supplied.',
    inputSchema: LawyerReviewNotesInput,
    inputSchemaJson: () => zodToInputSchema(LawyerReviewNotesInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      // We piggy-back on the agent-run `lawyer_review` workflow to get
      // audit-logged persistence. The workflow is expected to record
      // the notes and the decision and (for `approve`/`request_changes`)
      // transition the matter status.
      const started = await client.startAgentRun(args.matterId, {
        persona: 'lawyer',
        workflow: 'lawyer_review',
        input: {
          documentId: args.documentId ?? null,
          decision: args.decision,
          notes: args.notes,
          blockingIssues: args.blockingIssues,
        },
      });
      return ok(
        {
          matterId: args.matterId,
          runId: started.id,
          runStatus: started.status,
          decision: args.decision,
          notes: args.notes,
          blockingIssues: args.blockingIssues,
        },
        {
          confidence: 1,
          warnings: [
            'Review notes are user-supplied — they are recorded verbatim into the matter\'s event log.',
          ],
          meta: { tool: 'hukukos_lawyer_review_notes', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}
