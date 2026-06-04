/**
 * AgentRun — the auditable, persisted state of a single execution of the
 * AgentEngine.
 *
 * One `AgentRun` corresponds to one user request that drives a workflow of
 * steps. Steps are append-only — once a step is recorded, it is never mutated
 * (it may be superseded by a follow-up step, but the original is preserved
 * for audit).
 *
 * Fields:
 *  - `id`            — unique id for the run.
 *  - `matterId`      — the matter this run operates on.
 *  - `persona`       — which persona's perspective is steering the run.
 *  - `workflow`      — registered workflow id (e.g. "intake", "draft").
 *  - `status`        — terminal status; see below.
 *  - `steps`         — append-only ordered list of step records.
 *  - `inputSnapshot` — captured at the start; never mutated.
 *  - `outputSnapshot`— captured at the end; may be undefined while in flight.
 *  - `warnings`      — non-fatal issues collected during the run.
 *  - `errors`        — fatal errors collected during the run.
 *  - `confidence`    — agent self-assessed confidence (0..1).
 */
import { z } from 'zod';
import type { MatterId } from '@hukukos/legal-dsl';
import { asMatterId } from '@hukukos/legal-dsl';

// ---------- Status ----------

export const KNOWN_RUN_STATUSES = [
  'pending',
  'running',
  'awaiting_user',
  'awaiting_lawyer',
  'succeeded',
  'failed',
  'cancelled',
] as const;
export type RunStatus = (typeof KNOWN_RUN_STATUSES)[number];
export const RunStatusSchema = z.enum(KNOWN_RUN_STATUSES);

export const TERMINAL_RUN_STATUSES: ReadonlySet<RunStatus> = new Set<RunStatus>([
  'succeeded',
  'failed',
  'cancelled',
]);

// ---------- Persona ----------

export const KNOWN_PERSONAS = [
  'citizen_assistant',
  'lawyer_co_pilot',
  'legal_researcher',
  'petition_drafter',
  'source_validator',
  'precedent_analyst',
] as const;
export type Persona = (typeof KNOWN_PERSONAS)[number];
export const PersonaSchema = z.enum(KNOWN_PERSONAS);

// ---------- Step kinds ----------

/**
 * Steps are the auditable unit of work. Each step has a `kind` and a
 * `status`; `output` is populated when the step completes. `startedAt` and
 * `finishedAt` give wall-clock duration for metrics.
 *
 * Steps are intentionally generic: a step may run a tool, call the LLM,
 * ask the user, or wait for lawyer review. The UI subscribes to step
 * events to render progress.
 */
export const KNOWN_STEP_KINDS = [
  'classify',          // issue / domain classification
  'intake',            // user story → structured DSL
  'evidence_check',    // produce an evidence checklist
  'retrieve',          // call RAG
  'draft',             // produce a draft section
  'validate',          // validation pass
  'review',            // lawyer review (notes only, no replacement)
  'export',            // materialise the output document
  'clarify',           // ask the user for missing information
  'tool',              // generic tool invocation
  'wait',              // explicit wait (e.g. human-in-the-loop)
  'subagent',          // dispatched child run
] as const;
export type StepKind = (typeof KNOWN_STEP_KINDS)[number];
export const StepKindSchema = z.enum(KNOWN_STEP_KINDS);

export const KNOWN_STEP_STATUSES = [
  'pending',
  'running',
  'succeeded',
  'failed',
  'skipped',
  'awaiting_user',
  'awaiting_lawyer',
] as const;
export type StepStatus = (typeof KNOWN_STEP_STATUSES)[number];
export const StepStatusSchema = z.enum(KNOWN_STEP_STATUSES);

export interface AgentStep {
  /** Stable id within the run (e.g. "step_0001"). */
  id: string;
  /** 0-based ordinal in the run. */
  index: number;
  kind: StepKind;
  /** Short, human-readable label for the UI. */
  label: string;
  status: StepStatus;
  /** ISO 8601 timestamps. */
  startedAt: string;
  finishedAt?: string;
  /** Free-form input payload captured at start. */
  input?: unknown;
  /** Free-form output payload captured at completion. */
  output?: unknown;
  /** Step-local warnings (non-fatal). */
  warnings: string[];
  /** Step-local errors (one at most, fatal). */
  error?: string;
  /** Step-level confidence (0..1). */
  confidence?: number;
  /** Duration in milliseconds, captured on completion. */
  durationMs?: number;
  /** Tags for UI grouping (e.g. "ui:progress", "audience:lawyer"). */
  tags: string[];
}

// ---------- Snapshot ----------

export interface Snapshot<T> {
  /** ISO 8601 timestamp. */
  capturedAt: string;
  /** Captured value. */
  value: T;
}

// ---------- Confidence ----------

export const ConfidenceSchema = z.number().min(0).max(1);

// ---------- Run ----------

export interface AgentRunInput {
  matterId: MatterId;
  persona: Persona;
  workflow: string;
  input: unknown;
  /** Free-form workflow configuration (e.g. max retries, prompt overrides). */
  config?: Record<string, unknown>;
}

export interface AgentRun {
  id: string;
  matterId: MatterId;
  persona: Persona;
  workflow: string;
  status: RunStatus;
  steps: AgentStep[];
  inputSnapshot: Snapshot<unknown>;
  outputSnapshot?: Snapshot<unknown>;
  warnings: string[];
  errors: string[];
  confidence: number;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
  /** Trace links to sub-runs (e.g. when a step dispatches another agent). */
  childRunIds: string[];
  metadata: Record<string, unknown>;
}

// ---------- Schemas ----------

export const AgentStepSchema = z.object({
  id: z.string(),
  index: z.number().int().nonnegative(),
  kind: StepKindSchema,
  label: z.string().min(1).max(256),
  status: StepStatusSchema,
  startedAt: z.string(),
  finishedAt: z.string().optional(),
  input: z.unknown().optional(),
  output: z.unknown().optional(),
  warnings: z.array(z.string()).default([]),
  error: z.string().optional(),
  confidence: ConfidenceSchema.optional(),
  durationMs: z.number().nonnegative().optional(),
  tags: z.array(z.string()).default([]),
});

export const AgentRunSchema = z.object({
  id: z.string(),
  matterId: z.string().min(1),
  persona: PersonaSchema,
  workflow: z.string().min(1),
  status: RunStatusSchema,
  steps: z.array(AgentStepSchema),
  inputSnapshot: z.object({ capturedAt: z.string(), value: z.unknown() }),
  outputSnapshot: z
    .object({ capturedAt: z.string(), value: z.unknown() })
    .optional(),
  warnings: z.array(z.string()).default([]),
  errors: z.array(z.string()).default([]),
  confidence: ConfidenceSchema.default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
  startedAt: z.string().optional(),
  finishedAt: z.string().optional(),
  childRunIds: z.array(z.string()).default([]),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

// ---------- In-memory store (suitable for tests + single-process workers) ----------
//
// The agent engine itself is storage-agnostic. `InMemoryAgentRunStore` is a
// canonical implementation used by tests and as a reference for production
// adapters (Postgres, etc.).

export interface AgentRunStore {
  save(run: AgentRun): Promise<void>;
  get(id: string): Promise<AgentRun | undefined>;
  list(filter?: { matterId?: MatterId; status?: RunStatus }): Promise<AgentRun[]>;
  /** Append-only — never replaces an existing step with the same id. */
  appendStep(id: string, step: AgentStep): Promise<void>;
}

export class InMemoryAgentRunStore implements AgentRunStore {
  private readonly runs = new Map<string, AgentRun>();

  async save(run: AgentRun): Promise<void> {
    this.runs.set(run.id, run);
  }

  async get(id: string): Promise<AgentRun | undefined> {
    return this.runs.get(id);
  }

  async list(filter?: { matterId?: MatterId; status?: RunStatus }): Promise<AgentRun[]> {
    const all = Array.from(this.runs.values());
    return all.filter((r) => {
      if (filter?.matterId && r.matterId !== filter.matterId) return false;
      if (filter?.status && r.status !== filter.status) return false;
      return true;
    });
  }

  async appendStep(id: string, step: AgentStep): Promise<void> {
    const r = this.runs.get(id);
    if (!r) throw new Error(`AgentRun ${id} not found`);
    // Append-only: if a step with the same id already exists, refuse.
    if (r.steps.some((s) => s.id === step.id)) {
      throw new Error(`Step ${step.id} already exists in run ${id}`);
    }
    r.steps.push(step);
    r.updatedAt = new Date().toISOString();
  }
}

// ---------- ID helpers ----------

let __runCounter = 0;
let __stepCounter = 0;

/**
 * Generate a new run id. Defaults to `run_<hex>`; tests can pin via
 * `setIdDeterministic(true)` to get sequential ids for snapshots.
 */
export function newRunId(deterministic = false): string {
  if (deterministic) {
    __runCounter += 1;
    return `run_${__runCounter.toString(36).padStart(4, '0')}`;
  }
  const rnd = (): string =>
    Array.from({ length: 3 }, () =>
      Math.floor(Math.random() * 0x1_0000).toString(16).padStart(4, '0'),
    ).join('').slice(0, 12);
  return `run_${rnd()}`;
}

export function newStepId(deterministic = false): string {
  if (deterministic) {
    __stepCounter += 1;
    return `step_${__stepCounter.toString(36).padStart(4, '0')}`;
  }
  const rnd = (): string =>
    Array.from({ length: 2 }, () =>
      Math.floor(Math.random() * 0x1_0000).toString(16).padStart(4, '0'),
    ).join('').slice(0, 8);
  return `step_${rnd()}`;
}

/** Reset the deterministic counters (test-only helper). */
export function resetIdCounters(): void {
  __runCounter = 0;
  __stepCounter = 0;
}

// ---------- Factories ----------

export function createAgentRun(input: AgentRunInput, opts: { id?: string; deterministic?: boolean } = {}): AgentRun {
  const now = new Date().toISOString();
  return {
    id: opts.id ?? newRunId(opts.deterministic),
    matterId: input.matterId,
    persona: input.persona,
    workflow: input.workflow,
    status: 'pending',
    steps: [],
    inputSnapshot: { capturedAt: now, value: input.input },
    warnings: [],
    errors: [],
    confidence: 0,
    createdAt: now,
    updatedAt: now,
    childRunIds: [],
    metadata: { ...(input.config ?? {}) },
  };
}

// ---------- Helpers ----------

export function isTerminalRunStatus(status: RunStatus): boolean {
  return TERMINAL_RUN_STATUSES.has(status);
}

/** Re-export for convenience. */
export { asMatterId };
