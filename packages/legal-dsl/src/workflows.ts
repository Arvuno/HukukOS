/**
 * Workflow types and lifecycle states.
 *
 * A `LegalWorkflowType` is the kind of artefact we are producing for a
 * matter — a CIMER complaint, a KVKK application, an UYAP-ready petition,
 * etc. A `WorkflowState` is the current position in the matter's lifecycle.
 */
import { z } from 'zod';
import { ISODateTimeSchema } from './primitives.js';

export const KNOWN_LEGAL_WORKFLOW_TYPES = [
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
] as const;

export type LegalWorkflowType = (typeof KNOWN_LEGAL_WORKFLOW_TYPES)[number];

export const LegalWorkflowTypeSchema = z.enum(KNOWN_LEGAL_WORKFLOW_TYPES);

export const KNOWN_WORKFLOW_STATES = [
  // Intake
  'draft_intake',
  'awaiting_clarification',
  // Classification
  'classifying',
  'classified',
  // Drafting
  'gathering_sources',
  'drafting',
  'awaiting_lawyer_review',
  // Outcome
  'ready_for_dispatch',
  'dispatched',
  'closed_success',
  'closed_failure',
  'closed_abandoned',
] as const;

export type WorkflowState = (typeof KNOWN_WORKFLOW_STATES)[number];

export const WorkflowStateSchema = z.enum(KNOWN_WORKFLOW_STATES);

/**
 * A single transition in a matter's lifecycle. Workflow history is
 * append-only — never mutate or delete a transition once recorded.
 */
export const WorkflowTransitionSchema = z.object({
  from: WorkflowStateSchema,
  to: WorkflowStateSchema,
  at: ISODateTimeSchema,
  reason: z.string().min(1).max(2_000).optional(),
  actor: z
    .object({
      kind: z.enum(['user', 'agent', 'lawyer', 'system']),
      id: z.string().optional(),
    })
    .optional(),
});
export type WorkflowTransition = z.infer<typeof WorkflowTransitionSchema>;

export const WorkflowSnapshotSchema = z.object({
  type: LegalWorkflowTypeSchema,
  state: WorkflowStateSchema,
  history: z.array(WorkflowTransitionSchema).default([]),
  /** Free-form code for adapter-specific workflow variants. */
  customWorkflowCode: z.string().min(1).max(128).optional(),
});
export type WorkflowSnapshot = z.infer<typeof WorkflowSnapshotSchema>;

/** Terminal states that should not transition further without explicit reopen. */
export const TERMINAL_WORKFLOW_STATES: ReadonlySet<WorkflowState> = new Set<WorkflowState>([
  'closed_success',
  'closed_failure',
  'closed_abandoned',
]);

export function isTerminalWorkflowState(state: WorkflowState): boolean {
  return TERMINAL_WORKFLOW_STATES.has(state);
}
