import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const StepType = z.enum([
  'intake',
  'classify',
  'retrieve_sources',
  'checklist',
  'draft',
  'review_citations',
  'finalize',
]);
export type StepTypeT = z.infer<typeof StepType>;

export const StepStatus = z.enum(['pending', 'running', 'complete', 'needs_input', 'error']);
export type StepStatusT = z.infer<typeof StepStatus>;

export const AgentStep = z.object({
  id: Id,
  type: StepType,
  status: StepStatus,
  name: NonEmptyString,
  summary: z.string(),
  startedAt: IsoDateString.optional(),
  completedAt: IsoDateString.optional(),
  durationMs: z.number().int().nonnegative().optional(),
  toolCalls: z
    .array(
      z.object({
        tool: NonEmptyString,
        input: z.record(z.string(), z.unknown()),
        output: z.record(z.string(), z.unknown()).optional(),
        at: IsoDateString,
      }),
    )
    .optional(),
  tokenEstimate: z.number().int().nonnegative().optional(),
  promptForUser: z.string().optional(),
});
export type AgentStepT = z.infer<typeof AgentStep>;

export const AgentRun = z.object({
  id: Id,
  matterId: Id,
  status: z.enum(['queued', 'running', 'paused', 'complete', 'failed']),
  steps: z.array(AgentStep),
  startedAt: IsoDateString,
  completedAt: IsoDateString.optional(),
});
export type AgentRunT = z.infer<typeof AgentRun>;

export const AgentRunList = z.array(AgentRun);

export const AdvanceInput = z.object({
  stepId: Id,
  action: z.enum(['approve', 'reject', 'edit', 'skip']),
  payload: z.record(z.string(), z.unknown()).optional(),
});
export type AdvanceInputT = z.infer<typeof AdvanceInput>;
