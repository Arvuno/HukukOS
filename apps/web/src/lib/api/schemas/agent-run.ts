import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

// Engine-aligned step kinds (from @hukukos/agent-engine). Exact subset —
// hand-mirrored (no engine import in browser bundle).
export const StepKind = z.enum([
  'classify', 'intake', 'evidence_check', 'retrieve', 'draft',
  'validate', 'review', 'export', 'clarify', 'tool', 'wait', 'subagent',
]);
export type StepKindT = z.infer<typeof StepKind>;

// Engine-aligned run status. Exact subset of KNOWN_RUN_STATUSES.
export const RunStatus = z.enum([
  'pending', 'running', 'awaiting_user', 'awaiting_lawyer',
  'succeeded', 'failed', 'cancelled',
]);
export type RunStatusT = z.infer<typeof RunStatus>;

// Engine-aligned step status. Exact subset of KNOWN_STEP_STATUSES.
export const StepStatus = z.enum([
  'pending', 'running', 'succeeded', 'failed', 'skipped',
  'awaiting_user', 'awaiting_lawyer',
]);
export type StepStatusT = z.infer<typeof StepStatus>;

// Engine-aligned persona set.
export const Persona = z.enum([
  'citizen_assistant', 'lawyer_co_pilot', 'legal_researcher',
  'petition_drafter', 'source_validator', 'precedent_analyst',
]);
export type PersonaT = z.infer<typeof Persona>;

export const AgentStep = z.object({
  id: Id,
  index: z.number().int().nonnegative(),
  kind: StepKind,
  label: NonEmptyString,
  status: StepStatus,
  startedAt: IsoDateString,
  finishedAt: IsoDateString.optional(),
  durationMs: z.number().int().nonnegative().optional(),
  error: z.string().optional(),
  tags: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1).optional(),
});
export type AgentStepT = z.infer<typeof AgentStep>;

export const AgentRun = z.object({
  id: Id,
  matterId: Id,
  persona: Persona,
  workflow: NonEmptyString,
  status: RunStatus,
  inputSnapshot: z
    .object({ capturedAt: IsoDateString, value: z.unknown() })
    .optional(),
  outputSnapshot: z
    .object({ capturedAt: IsoDateString, value: z.unknown() })
    .optional(),
  warnings: z.array(z.string()).default([]),
  errors: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1),
  createdAt: IsoDateString,
  startedAt: IsoDateString.optional(),
  finishedAt: IsoDateString.optional(),
  updatedAt: IsoDateString,
  steps: z.array(AgentStep).default([]),
});
export type AgentRunT = z.infer<typeof AgentRun>;

export const AgentRunList = z.object({ items: z.array(AgentRun) });
export type AgentRunListT = z.infer<typeof AgentRunList>;

export const StartAgentRun = z.object({
  persona: Persona,
  workflow: NonEmptyString,
  input: z.record(z.string(), z.unknown()).default({}),
  config: z.record(z.string(), z.unknown()).optional(),
});
export type StartAgentRunT = z.infer<typeof StartAgentRun>;

// Keep the legacy AdvanceInput export for now (it will be removed in Task 1.2
// when the client is migrated). Stays for any straggler imports.
export const AdvanceInput = z.object({
  stepId: Id,
  action: z.enum(['approve', 'reject', 'edit', 'skip']),
  payload: z.record(z.string(), z.unknown()).optional(),
});
export type AdvanceInputT = z.infer<typeof AdvanceInput>;
