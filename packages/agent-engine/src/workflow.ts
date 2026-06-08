/**
 * Workflows — named, reusable pipelines of agent steps.
 *
 * A workflow is a pure data structure: a sequence of step definitions, each
 * referencing a registered tool or an LLM call. The AgentEngine interprets
 * a workflow and executes it step by step, recording an `AgentStep` for each.
 *
 * Why a data structure rather than imperative code?
 *  - Workflows are inspectable: the UI can render the planned steps before
 *    execution, so a lawyer can review and (when supported) edit the plan.
 *  - Workflows are testable: tests construct a workflow and assert the
 *    resulting run, with no engine branching required.
 *  - Workflows are versioned: a workflow id maps to a registered definition,
 *    so two different registrations of the same id fail loudly.
 *
 * Workflows are *deterministic* in the sense that for the same input and
 * same registered tool implementations, they always produce the same step
 * sequence. Where the LLM is called, the output may vary; that is recorded
 * as step output, not as a control-flow change.
 */
import { z } from 'zod';
import type { Persona, StepKind } from './run.js';

// ---------- Step definition ----------

export interface StepDefinitionBase {
  /** Stable id within the workflow. */
  id: string;
  /** Human-readable label. */
  label: string;
  /** Kind of step, used by the UI for grouping. */
  kind: StepKind;
  /** Number of retry attempts on failure (default 1 = no retry). */
  retries?: number;
  /** Tags for UI grouping. */
  tags?: string[];
  /** Optional precondition; if it returns false, the step is skipped. */
  when?: 'always' | 'on_user_input' | 'on_clarifications_present';
}

/**
 * A step that calls the LLM. The engine assembles the prompt from the
 * runtime context (matter snapshot, prior step outputs) and invokes the
 * LLM provider.
 */
export interface LlmStepDefinition extends StepDefinitionBase {
  kind: StepKind;
  invoke: 'llm';
  /** System prompt. */
  system?: string;
  /** User prompt template. Supports `{{path.to.value}}` substitutions. */
  prompt: string;
  /** Optional JSON schema name (used to pick a typed extraction). */
  schemaName?: string;
  /** Schema reference (zod or JSON Schema) when extracting structured data. */
  schema?: z.ZodTypeAny | Record<string, unknown>;
  /** Max output tokens. */
  maxTokens?: number;
  /** Temperature 0..1. Default 0.2 — low for deterministic extraction. */
  temperature?: number;
}

/**
 * A step that invokes a registered tool by name. The engine looks up the
 * tool in the registry and dispatches the call.
 */
export interface ToolStepDefinition extends StepDefinitionBase {
  kind: StepKind;
  invoke: 'tool';
  tool: string;
  /** Tool input — substituted at runtime. */
  input: unknown;
}

/**
 * A step that just records output derived from prior steps. Useful for
 * aggregating per-step outputs into the final AgentRun output.
 */
export interface FinalizeStepDefinition extends StepDefinitionBase {
  invoke: 'finalize';
  /** Path into the run context to extract the final output. */
  from: string;
  /** Optional named post-processor to run on the assembled output. */
  postProcess?: 'validate-narrative' | string;
}

export type WorkflowStepDefinition =
  | (LlmStepDefinition & { invoke: 'llm' })
  | (ToolStepDefinition & { invoke: 'tool' })
  | (FinalizeStepDefinition & { invoke: 'finalize' });

// ---------- Workflow ----------

export interface WorkflowDefinition {
  /** Stable id; e.g. "intake", "draft", "validate". */
  id: string;
  /** Single-line description. */
  description: string;
  /** Personas allowed to run this workflow. */
  personas: Persona[];
  /** Optional domain restriction (e.g. "consumer_law"). */
  domains?: string[];
  /** Ordered steps. */
  steps: WorkflowStepDefinition[];
  /** Default configuration values, merged with caller-supplied config. */
  defaults?: Record<string, unknown>;
}

// ---------- Registry ----------

export class WorkflowRegistry {
  private readonly workflows = new Map<string, WorkflowDefinition>();

  register(workflow: WorkflowDefinition): this {
    if (this.workflows.has(workflow.id)) {
      throw new Error(`Workflow "${workflow.id}" already registered`);
    }
    // Validate step ids are unique.
    const ids = new Set<string>();
    for (const step of workflow.steps) {
      if (ids.has(step.id)) {
        throw new Error(`Workflow "${workflow.id}" has duplicate step id "${step.id}"`);
      }
      ids.add(step.id);
    }
    this.workflows.set(workflow.id, workflow);
    return this;
  }

  get(id: string): WorkflowDefinition | undefined {
    return this.workflows.get(id);
  }

  list(): readonly WorkflowDefinition[] {
    return Array.from(this.workflows.values());
  }

  /**
   * Look up a workflow, throwing if not found. Helpful in agent code where
   * a missing workflow is a programmer error.
   */
  require(id: string): WorkflowDefinition {
    const w = this.workflows.get(id);
    if (!w) throw new Error(`Workflow "${id}" is not registered`);
    return w;
  }
}

// ---------- Substitution helper ----------

/**
 * Substitute `{{path.to.value}}` placeholders in a template using the
 * given context object. Missing values become empty strings. Dotted
 * segments are walked; arrays use numeric indices.
 */
export function substituteTemplate(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{\s*([\w.[\]]+)\s*\}\}/g, (_match, path: string) => {
    const segments = path.split('.').flatMap((s) => s.split(/[\[\]]+/).filter(Boolean));
    let cur: unknown = context;
    for (const seg of segments) {
      if (cur === null || cur === undefined) return '';
      if (typeof cur !== 'object') return '';
      cur = (cur as Record<string, unknown>)[seg];
    }
    if (cur === null || cur === undefined) return '';
    if (typeof cur === 'string') return cur;
    if (typeof cur === 'number' || typeof cur === 'boolean') return String(cur);
    return JSON.stringify(cur);
  });
}
