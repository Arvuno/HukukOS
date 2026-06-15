/**
 * Intake tools — `hukukos_classify_issue`, `hukukos_extract_facts`,
 * `hukukos_generate_missing_questions`.
 *
 * All of these trigger an agent run on the API. We start the run
 * and poll for completion with a short timeout. If the run hasn't
 * finished, we return the partial state and a warning.
 */
import { z } from 'zod';
import { ok, type McpResult } from '../result.js';
import { zodToInputSchema } from './registry.js';
import type { ToolDefinition } from './registry.js';
import type { HukukosApiClient, AgentRunSummary } from '../api-client.js';

const PersonaEnum = z.enum(['citizen', 'lawyer', 'judge', 'researcher']);

const CommonMatterInput = {
  matterId: z.string().uuid().describe('Matter id.'),
  persona: PersonaEnum.default('lawyer'),
};

export const ClassifyIssueInput = z.object({
  ...CommonMatterInput,
  story: z.string().min(3).max(20_000).optional().describe('Optional user story override. If omitted, the engine uses the matter\'s stored intake story.'),
  wait: z.boolean().default(true).describe('Wait for the agent run to complete (default true, max 10s).'),
});

export const ExtractFactsInput = z.object({
  ...CommonMatterInput,
  story: z.string().min(3).max(20_000).optional(),
  wait: z.boolean().default(true),
});

export const GenerateMissingQuestionsInput = z.object({
  ...CommonMatterInput,
  wait: z.boolean().default(true),
});

const POLL_INTERVAL_MS = 500;
const POLL_MAX_MS = 10_000;

async function runWorkflowAndMaybeWait(
  client: HukukosApiClient,
  matterId: string,
  workflow:
    | 'intake'
    | 'classify'
    | 'extract_facts'
    | 'missing_questions'
    | 'validate_draft'
    | 'evidence_checklist'
    | 'lawyer_review',
  persona: z.infer<typeof PersonaEnum>,
  input: unknown,
  wait: boolean,
): Promise<{ run: AgentRunSummary & { steps?: Array<{ id: string; kind: string; status: string; output?: unknown }> }; waitedMs: number; stillRunning: boolean }> {
  const started = await client.startAgentRun(matterId, {
    persona,
    workflow,
    input,
  });
  if (!wait) {
    return { run: started, waitedMs: 0, stillRunning: true };
  }
  const t0 = Date.now();
  while (Date.now() - t0 < POLL_MAX_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const r = await client.getAgentRun(started.id);
    if (r.status === 'completed' || r.status === 'failed' || r.status === 'cancelled') {
      return { run: r, waitedMs: Date.now() - t0, stillRunning: false };
    }
  }
  const r = await client.getAgentRun(started.id);
  return { run: r, waitedMs: Date.now() - t0, stillRunning: true };
}

export function makeClassifyIssueTool(): ToolDefinition {
  return {
    name: 'hukukos_classify_issue',
    description:
      'Classify a legal issue: detect the legal domain (is, ceza, idare, vergi, etc.), the ' +
      'authority level (bireysel / idari / yargisal), and the petition type. Triggers an ' +
      'agent run on the matter; the returned `domain`, `workflowType`, and `authorityLevel` ' +
      'are written to the matter\'s DSL.',
    inputSchema: ClassifyIssueInput,
    inputSchemaJson: () => zodToInputSchema(ClassifyIssueInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const r = await runWorkflowAndMaybeWait(
        client,
        args.matterId,
        'classify',
        args.persona,
        args.story ? { story: args.story } : {},
        args.wait,
      );
      const warnings: string[] = [];
      if (r.stillRunning) warnings.push('classification run is still in progress; re-call to get the final state');
      return ok(
        {
          runId: r.run.id,
          status: r.run.status,
          workflow: r.run.workflow,
          output: r.run.outputSnapshot ?? null,
          confidence: r.run.confidence ?? 0.5,
          warnings: r.run.warnings ?? [],
        },
        {
          confidence: r.run.confidence ?? 0.5,
          warnings,
          meta: { tool: 'hukukos_classify_issue', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

export function makeExtractFactsTool(): ToolDefinition {
  return {
    name: 'hukukos_extract_facts',
    description:
      'Extract structured facts from a user story: parties, dates, amounts, locations, and ' +
      'any other signals the engine can identify. Returns a JSON object keyed by fact type. ' +
      'Use this to populate the matter\'s DSL before drafting.',
    inputSchema: ExtractFactsInput,
    inputSchemaJson: () => zodToInputSchema(ExtractFactsInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const r = await runWorkflowAndMaybeWait(
        client,
        args.matterId,
        'extract_facts',
        args.persona,
        args.story ? { story: args.story } : {},
        args.wait,
      );
      const warnings: string[] = [];
      if (r.stillRunning) warnings.push('extraction run is still in progress; re-call to get the final state');
      return ok(
        {
          runId: r.run.id,
          status: r.run.status,
          workflow: r.run.workflow,
          output: r.run.outputSnapshot ?? null,
          confidence: r.run.confidence ?? 0.5,
          warnings: r.run.warnings ?? [],
        },
        {
          confidence: r.run.confidence ?? 0.5,
          warnings,
          meta: { tool: 'hukukos_extract_facts', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

export function makeGenerateMissingQuestionsTool(): ToolDefinition {
  return {
    name: 'hukukos_generate_missing_questions',
    description:
      'Given a partial matter DSL, list the questions a lawyer should ask the citizen to ' +
      'complete the file. Returns a structured array of { id, question, reason, blocking }. ' +
      'Use this after `hukukos_extract_facts` to drive the interview flow.',
    inputSchema: GenerateMissingQuestionsInput,
    inputSchemaJson: () => zodToInputSchema(GenerateMissingQuestionsInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const r = await runWorkflowAndMaybeWait(
        client,
        args.matterId,
        'missing_questions',
        args.persona,
        {},
        args.wait,
      );
      const warnings: string[] = [];
      if (r.stillRunning) warnings.push('question-generation run is still in progress; re-call to get the final state');
      return ok(
        {
          runId: r.run.id,
          status: r.run.status,
          workflow: r.run.workflow,
          output: r.run.outputSnapshot ?? null,
          confidence: r.run.confidence ?? 0.5,
          warnings: r.run.warnings ?? [],
        },
        {
          confidence: r.run.confidence ?? 0.5,
          warnings,
          meta: { tool: 'hukukos_generate_missing_questions', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

// Helper for tests
export const _internal = { POLL_INTERVAL_MS, POLL_MAX_MS };
