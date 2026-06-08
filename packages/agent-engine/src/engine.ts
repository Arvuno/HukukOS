/**
 * AgentEngine — the runtime that executes workflows.
 *
 * Responsibilities:
 *  1. Look up the requested workflow in the registry.
 *  2. Persist an `AgentRun` and emit a `run:created` event.
 *  3. Execute each step in order:
 *     - call the LLM (for `invoke: 'llm'` steps),
 *     - invoke a registered tool (for `invoke: 'tool'` steps),
 *     - collect the final output (for `invoke: 'finalize'` steps).
 *  4. Record an `AgentStep` for every step and persist it.
 *  5. Handle retries on failure; cap with the configured maxRetries.
 *  6. Stream progress events to subscribers.
 *  7. Capture the final output snapshot and emit `run:finished`.
 *
 * The engine is intentionally storage-agnostic: it accepts any
 * `AgentRunStore` implementation. The default in-memory store is suitable
 * for tests; production wires the Postgres-backed store.
 */
import { z } from 'zod';
import { ok, err, type Result, type HukukOSError } from '@hukukos/core';
import type { Logger } from 'pino';

import type { LlmProvider } from './provider.js';
import { AgentEventEmitter, type AgentEngineEvent, type AgentEngineEventHandler } from './events.js';
import type { Tool, ToolRegistry, ToolContext } from './tool.js';
import type { WorkflowRegistry, WorkflowDefinition, WorkflowStepDefinition } from './workflow.js';
import { substituteTemplate } from './workflow.js';
import {
  type AgentRun,
  type AgentStep,
  type AgentRunInput,
  type Persona,
  type StepKind,
  createAgentRun,
  newStepId,
} from './run.js';
import type { AgentRunStore } from './run.js';

// ---------- Engine errors ----------

export class WorkflowNotFoundError extends Error {
  readonly code = 'WORKFLOW_NOT_FOUND';
  constructor(public readonly workflowId: string) {
    super(`Workflow "${workflowId}" is not registered`);
    Object.setPrototypeOf(this, WorkflowNotFoundError.prototype);
  }
}

export class PersonaNotAllowedError extends Error {
  readonly code = 'PERSONA_NOT_ALLOWED';
  constructor(public readonly workflowId: string, public readonly persona: string) {
    super(`Persona "${persona}" is not allowed to run workflow "${workflowId}"`);
    Object.setPrototypeOf(this, PersonaNotAllowedError.prototype);
  }
}

export class StepExecutionError extends Error {
  readonly code = 'STEP_EXECUTION_ERROR';
  public override readonly cause: unknown;
  constructor(public readonly stepId: string, cause: unknown) {
    super(`Step "${stepId}" failed: ${(cause as Error)?.message ?? String(cause)}`);
    this.cause = cause;
    Object.setPrototypeOf(this, StepExecutionError.prototype);
  }
}

// ---------- Context passed to steps ----------

/**
 * The runtime context assembled for each step. Steps can read prior step
 * outputs and the original input. The engine keeps this object in-memory
 * only — it is not persisted.
 */
export interface StepRuntimeContext {
  runId: string;
  matterId: string;
  persona: Persona;
  workflow: WorkflowDefinition;
  input: unknown;
  config: Record<string, unknown>;
  /** Map of step id → final output. */
  stepOutputs: Map<string, unknown>;
  /** Working set of warnings accumulated so far. */
  warnings: string[];
  /** Working set of errors accumulated so far (fatal). */
  errors: string[];
  /** Tool registry for `invoke: 'tool'` steps. */
  tools: ToolRegistry;
  /** LLM provider. */
  llm: LlmProvider;
  /** Logger. */
  logger: Logger;
  /** Emitter. */
  emit: (event: AgentEngineEvent) => void;
  /** Percent complete (0..1) for UI. */
  progress: (stepId: string, message: string, percent?: number) => void;
  /** Warn without aborting. */
  warn: (message: string) => void;
  /** Abort the run early. */
  abort: (message: string) => never;
}

// ---------- Engine options ----------

export interface AgentEngineOptions {
  llm: LlmProvider;
  tools: ToolRegistry;
  workflows: WorkflowRegistry;
  store: AgentRunStore;
  logger: Logger;
  /** Default max retries per step if the step definition does not specify. */
  defaultMaxRetries?: number;
  /** Global run timeout in milliseconds. */
  runTimeoutMs?: number;
  /** Use deterministic ids (for tests / reproducible snapshots). */
  deterministicIds?: boolean;
  /** Extra subscribers attached at engine construction. */
  subscribers?: AgentEngineEventHandler[];
}

// ---------- Public surface ----------

export interface RunRequest {
  matterId: string;
  persona: Persona;
  workflow: string;
  input: unknown;
  config?: Record<string, unknown>;
  /** Optional pre-supplied run id (for tests / re-runs). */
  runId?: string;
}

export class AgentEngine {
  private readonly llm: LlmProvider;
  private readonly tools: ToolRegistry;
  private readonly workflows: WorkflowRegistry;
  private readonly store: AgentRunStore;
  private readonly logger: Logger;
  private readonly defaultMaxRetries: number;
  private readonly runTimeoutMs: number;
  private readonly deterministicIds: boolean;
  readonly emitter: AgentEventEmitter;

  constructor(opts: AgentEngineOptions) {
    this.llm = opts.llm;
    this.tools = opts.tools;
    this.workflows = opts.workflows;
    this.store = opts.store;
    this.logger = opts.logger;
    this.defaultMaxRetries = opts.defaultMaxRetries ?? 1;
    this.runTimeoutMs = opts.runTimeoutMs ?? 120_000;
    this.deterministicIds = opts.deterministicIds ?? false;
    this.emitter = new AgentEventEmitter();
    for (const sub of opts.subscribers ?? []) this.emitter.subscribe(sub);
  }

  /**
   * Run a workflow to completion. Returns a `Result<AgentRun, HukukOSError>`.
   *
   * The function:
   *  1. Validates the workflow and persona.
   *  2. Persists a new `AgentRun`.
   *  3. Executes each step, persisting each `AgentStep`.
   *  4. Emits progress events to subscribers.
   *  5. Captures the final output snapshot.
   */
  async run(req: RunRequest): Promise<Result<AgentRun, HukukOSError>> {
    const workflow = this.workflows.get(req.workflow);
    if (!workflow) return err(workflowNotFoundError(req.workflow));
    if (!workflow.personas.includes(req.persona)) {
      return err(personaNotAllowedError(req.workflow, req.persona));
    }

    const input: AgentRunInput = {
      matterId: req.matterId as AgentRunInput['matterId'],
      persona: req.persona,
      workflow: req.workflow,
      input: req.input,
      config: req.config,
    };
    let run: AgentRun;
    try {
      run = createAgentRun(input, { id: req.runId, deterministic: this.deterministicIds });
    } catch (e) {
      return err(toHukukOSError(e));
    }
    run.metadata = { ...workflow.defaults, ...(req.config ?? {}) };
    run.startedAt = run.createdAt;
    run.status = 'running';
    await this.store.save(run);

    this.emitter.emit({
      type: 'run:created',
      at: run.createdAt,
      run: { id: run.id, matterId: run.matterId, persona: run.persona, workflow: run.workflow },
    });
    this.emitter.emit({ type: 'run:status', at: run.createdAt, runId: run.id, status: 'running' });

    const ctx: StepRuntimeContext = {
      runId: run.id,
      matterId: run.matterId,
      persona: run.persona,
      workflow,
      input: req.input,
      config: run.metadata,
      stepOutputs: new Map(),
      warnings: run.warnings,
      errors: run.errors,
      tools: this.tools,
      llm: this.llm,
      logger: this.logger,
      emit: (e) => this.emitter.emit(e),
      progress: (stepId, message, percent) => {
        this.emitter.emit({ type: 'step:progress', at: now(), runId: run.id, stepId, message, percent });
      },
      warn: (message) => {
        run.warnings.push(message);
        this.emitter.emit({ type: 'warning', at: now(), runId: run.id, message });
      },
      abort: (message) => {
        throw new Error(message);
      },
    };

    const runStart = Date.now();
    let overallConfidence = 0;
    let confidenceSteps = 0;
    let finalOutput: unknown;

    try {
      for (let i = 0; i < workflow.steps.length; i++) {
        if (Date.now() - runStart > this.runTimeoutMs) {
          throw new Error(`Run timeout exceeded (${this.runTimeoutMs}ms)`);
        }
        const def = workflow.steps[i];
        if (!def) continue; // appease noUncheckedIndexedAccess

        // Honour config.restartFromStepId: skip steps at or before the named
        // step IF they have already produced output in this run. This makes
        // restart-from-step idempotent: callers (typically the API) start a
        // new run with the same workflow and seed ctx.stepOutputs with prior
        // outputs; the engine will then skip re-executing those steps and
        // resume from the next one. For a fresh run with no prior outputs
        // populated, this check is naturally a no-op and the loop runs as
        // before.
        const cfg = (ctx.config ?? {}) as Record<string, unknown>;
        const restartFromStepId =
          typeof cfg['restartFromStepId'] === 'string' ? cfg['restartFromStepId'] : undefined;
        if (restartFromStepId) {
          const restartIdx = workflow.steps.findIndex((s) => s.id === restartFromStepId);
          if (restartIdx >= 0 && i <= restartIdx && ctx.stepOutputs.has(def.id)) {
            // Step already done in a previous run — reuse its output and
            // skip re-execution. Fall through to record a synthetic step
            // record below marked as succeeded with the cached output.
            const cached = ctx.stepOutputs.get(def.id);
            const finishedAt = now();
            const stepRecord: AgentStep = {
              id: newStepId(this.deterministicIds),
              index: i,
              kind: def.kind as StepKind,
              label: def.label,
              status: 'succeeded',
              startedAt: finishedAt,
              finishedAt,
              durationMs: 0,
              warnings: [],
              tags: def.tags ?? [],
              output: cached,
              confidence: readConfidence(cached),
            };
            if (typeof stepRecord.confidence === 'number') {
              overallConfidence += stepRecord.confidence;
              confidenceSteps += 1;
            }
            run.steps.push(stepRecord);
            run.updatedAt = finishedAt;
            await this.store.save(run);
            this.emitter.emit({
              type: 'step:completed',
              at: finishedAt,
              runId: run.id,
              step: cloneStep(stepRecord),
            });
            if (def.invoke === 'finalize') {
              finalOutput = lookupPath(ctx.stepOutputs, (def as { from: string }).from);
            }
            continue;
          }
        }

        const stepRecord: AgentStep = {
          id: newStepId(this.deterministicIds),
          index: i,
          kind: def.kind as StepKind,
          label: def.label,
          status: 'running',
          startedAt: now(),
          warnings: [],
          tags: def.tags ?? [],
        };
        run.steps.push(stepRecord);
        run.updatedAt = stepRecord.startedAt;
        await this.store.save(run);
        this.emitter.emit({ type: 'step:started', at: stepRecord.startedAt, runId: run.id, step: stepRecord });

        try {
          const output = await this.executeStepWithRetry(def, ctx);
          stepRecord.output = output;
          stepRecord.confidence = readConfidence(output);
          if (typeof stepRecord.confidence === 'number') {
            overallConfidence += stepRecord.confidence;
            confidenceSteps += 1;
          }
          ctx.stepOutputs.set(def.id, output);
        } catch (caughtErr) {
          stepRecord.status = 'failed';
          stepRecord.error = (caughtErr as Error).message;
          stepRecord.finishedAt = now();
          stepRecord.durationMs = duration(stepRecord.startedAt, stepRecord.finishedAt);
          await this.persistStep(run, stepRecord);
          this.emitter.emit({
            type: 'step:failed',
            at: stepRecord.finishedAt,
            runId: run.id,
            stepId: stepRecord.id,
            error: stepRecord.error ?? 'unknown',
          });
          run.status = 'failed';
          run.errors.push(stepRecord.error ?? 'unknown');
          run.finishedAt = now();
          run.updatedAt = run.finishedAt;
          run.confidence = confidenceSteps > 0 ? overallConfidence / confidenceSteps : 0;
          await this.store.save(run);
          this.emitter.emit({ type: 'run:finished', at: run.finishedAt, run: cloneRun(run) });
          return err(toHukukOSError(new StepExecutionError(def.id, caughtErr)));
        }

        stepRecord.status = 'succeeded';
        stepRecord.finishedAt = now();
        stepRecord.durationMs = duration(stepRecord.startedAt, stepRecord.finishedAt);
        await this.persistStep(run, stepRecord);
        this.emitter.emit({
          type: 'step:completed',
          at: stepRecord.finishedAt,
          runId: run.id,
          step: cloneStep(stepRecord),
        });

        if (def.invoke === 'finalize') {
          finalOutput = lookupPath(ctx.stepOutputs, (def as { from: string }).from);
        }
      }

      run.status = 'succeeded';
      run.confidence = confidenceSteps > 0 ? overallConfidence / confidenceSteps : 0.5;
      run.outputSnapshot = { capturedAt: now(), value: finalOutput };
      run.finishedAt = now();
      run.updatedAt = run.finishedAt;
      await this.store.save(run);
      this.emitter.emit({ type: 'run:finished', at: run.finishedAt, run: cloneRun(run) });
      return ok(cloneRun(run));
    } catch (e) {
      run.status = 'failed';
      run.errors.push((e as Error).message);
      run.finishedAt = now();
      run.updatedAt = run.finishedAt;
      run.confidence = confidenceSteps > 0 ? overallConfidence / confidenceSteps : 0;
      await this.store.save(run);
      this.emitter.emit({ type: 'run:finished', at: run.finishedAt, run: cloneRun(run) });
      return err(toHukukOSError(e));
    }
  }

  // ---------- Internals ----------

  private async executeStepWithRetry(
    def: WorkflowStepDefinition,
    ctx: StepRuntimeContext,
  ): Promise<unknown> {
    const max = def.retries ?? this.defaultMaxRetries;
    let attempt = 0;
    let lastErr: unknown;
    while (attempt < max) {
      try {
        return await this.executeStep(def, ctx);
      } catch (err) {
        lastErr = err;
        attempt += 1;
        ctx.logger.warn({ step: def.id, attempt }, 'step failed, retrying');
        if (attempt >= max) break;
      }
    }
    throw lastErr;
  }

  private async executeStep(def: WorkflowStepDefinition, _ctx: StepRuntimeContext): Promise<unknown> {
    if (def.invoke === 'llm') {
      return this.executeLlmStep(def, _ctx);
    }
    if (def.invoke === 'tool') {
      return this.executeToolStep(def, _ctx);
    }
    if (def.invoke === 'finalize') {
      // Finalize steps don't produce output themselves; the engine reads
      // `def.from` and stores it on the run. Return the value here so it
      // shows up in `stepOutputs` for downstream workflows.
      const out = lookupPath(_ctx.stepOutputs, def.from);
      // Run an optional named post-processor on the assembled output.
      if (def.postProcess === 'validate-narrative') {
        const { validateNarrative } = await import('@hukukos/rag');
        // Out is the assembled LLM/tool output; structural shape is the
        // workflow author's responsibility. Cast is intentional and
        // matches the precedent-analysis workflow's PerPrecedent shape.
        validateNarrative(out as Parameters<typeof validateNarrative>[0]);
      }
      return out;
    }
    throw new Error(`Unknown step invoke: ${(def as { invoke: string }).invoke}`);
  }

  private async executeLlmStep(
    def: WorkflowStepDefinition & { invoke: 'llm' },
    ctx: StepRuntimeContext,
  ): Promise<unknown> {
    const prompt = substituteTemplate(def.prompt, {
      input: ctx.input,
      config: ctx.config,
      matterId: ctx.matterId,
      persona: ctx.persona,
      steps: Object.fromEntries(ctx.stepOutputs),
    });
    const system = def.system
      ? substituteTemplate(def.system, {
          input: ctx.input,
          config: ctx.config,
          matterId: ctx.matterId,
          persona: ctx.persona,
        })
      : undefined;

    if (def.schema) {
      // Structured extraction.
      const r = await ctx.llm.completeStructured({
        schema: def.schema,
        schemaName: def.schemaName ?? def.id,
        system,
        user: prompt,
        maxTokens: def.maxTokens,
        model: undefined,
      });
      ctx.logger.info(
        { step: def.id, model: r.model, usage: r.usage },
        'LLM structured step completed',
      );
      return r.value;
    }

    // Free-form text.
    const messages = [
      ...(system ? [{ role: 'system' as const, content: system }] : []),
      { role: 'user' as const, content: prompt },
    ];
    const r = await ctx.llm.chat(messages, {
      temperature: def.temperature,
      maxTokens: def.maxTokens,
    });
    ctx.logger.info({ step: def.id, model: r.model, usage: r.usage }, 'LLM text step completed');
    return { text: r.text, model: r.model, usage: r.usage };
  }

  private async executeToolStep(
    def: WorkflowStepDefinition & { invoke: 'tool' },
    ctx: StepRuntimeContext,
  ): Promise<unknown> {
    const tool: Tool<unknown, unknown> | undefined = ctx.tools.get(def.tool);
    if (!tool) throw new Error(`Tool "${def.tool}" is not registered`);

    // Substitute templates recursively. The tool input may be a string,
    // a plain object whose leaf values are strings with `{{...}}` placeholders,
    // or an array of such strings. We walk it depth-first and replace leaves.
    const subCtx = {
      input: ctx.input,
      config: ctx.config,
      steps: Object.fromEntries(ctx.stepOutputs),
    };
    const substituted = typeof def.input === 'string'
      ? substituteTemplate(def.input, subCtx)
      : substituteDeep(def.input, subCtx);

    const toolCtx: ToolContext = {
      runId: ctx.runId,
      matterId: ctx.matterId,
      persona: ctx.persona,
      progress: (msg, percent) => ctx.progress(def.id, msg, percent),
      warn: (msg) => ctx.warn(msg),
    };
    const parsedInput = tool.spec.inputSchema.parse(substituted);
    const out = await tool.invoke(parsedInput, toolCtx);
    return tool.spec.outputSchema.parse(out);
  }

  private async persistStep(run: AgentRun, _step: AgentStep): Promise<void> {
    // Re-save the entire run; the in-memory store supports appendStep
    // (which would refuse duplicates), so we update the existing record.
    run.updatedAt = now();
    await this.store.save(run);
  }

  /** Convenience: subscribe to events with a callback. */
  subscribe(handler: AgentEngineEventHandler): () => void {
    return this.emitter.subscribe(handler);
  }

  /** Convenience: stream events as an async iterable. */
  events(): AsyncIterable<AgentEngineEvent> {
    return this.emitter.events();
  }
}

// ---------- Helpers ----------

function now(): string {
  return new Date().toISOString();
}

function duration(start: string, end: string): number {
  return new Date(end).getTime() - new Date(start).getTime();
}

function cloneStep(s: AgentStep): AgentStep {
  return { ...s };
}

function cloneRun(r: AgentRun): AgentRun {
  return {
    ...r,
    steps: r.steps.map(cloneStep),
    warnings: [...r.warnings],
    errors: [...r.errors],
    childRunIds: [...r.childRunIds],
  };
}

function lookupPath(map: Map<string, unknown>, path: string): unknown {
  if (path.includes('.')) {
    // dotted path into the stepOutputs map (treated as object)
    const [head, ...rest] = path.split('.');
    if (!head) return undefined;
    const root = map.get(head);
    return walk(root, rest.join('.'));
  }
  return map.get(path);
}

/**
 * Recursively walk a value and replace any string leaf that contains
 * `{{...}}` placeholders with the substituted value. Objects and arrays
 * are walked depth-first. Non-string values pass through unchanged.
 *
 * Special cases:
 *  - When a string is exactly one `{{path}}` placeholder and the
 *    resolved value is a non-primitive (object / array), the resolved
 *    value is returned as-is rather than being stringified. This lets
 *    tool inputs like `{ extraction: '{{steps.intake}}' }` pass the
 *    structured object directly to the tool.
 *  - When a string is exactly one `{{path}}` placeholder and the
 *    resolved value is a number or boolean, the resolved value is
 *    returned in its native type (so config values like
 *    `{{config.maxPassages}}` are not accidentally stringified).
 */
function substituteDeep(value: unknown, ctx: Record<string, unknown>): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    const fullMatch = /^\s*\{\{\s*([\w.[\]]+)\s*\}\}\s*$/.exec(value);
    if (fullMatch && fullMatch[1]) {
      const resolved = resolvePath(ctx, fullMatch[1]);
      if (resolved !== undefined && (typeof resolved === 'object' || typeof resolved === 'number' || typeof resolved === 'boolean')) {
        return resolved;
      }
    }
    if (value.includes('{{')) return substituteTemplate(value, ctx);
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((v) => substituteDeep(v, ctx));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = substituteDeep(v, ctx);
    }
    return out;
  }
  return value;
}

function resolvePath(ctx: Record<string, unknown>, path: string): unknown {
  const segments = path.split('.').flatMap((s) => s.split(/[\[\]]+/).filter(Boolean));
  let cur: unknown = ctx;
  for (const seg of segments) {
    if (cur === null || cur === undefined) return undefined;
    if (typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

function walk(value: unknown, path: string): unknown {
  if (value === null || value === undefined) return undefined;
  if (!path) return value;
  const segments = path.split('.').flatMap((s) => s.split(/[\[\]]+/).filter(Boolean));
  let cur: unknown = value;
  for (const seg of segments) {
    if (cur === null || cur === undefined) return undefined;
    if (typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

function readConfidence(output: unknown): number | undefined {
  if (output === null || output === undefined) return undefined;
  if (typeof output === 'object' && 'confidence' in (output as Record<string, unknown>)) {
    const c = (output as { confidence: unknown }).confidence;
    if (typeof c === 'number' && c >= 0 && c <= 1) return c;
  }
  return undefined;
}

function workflowNotFoundError(id: string): HukukOSError {
  return new (class extends Error {
    readonly code = 'WORKFLOW_NOT_FOUND';
    readonly statusCode = 404;
  })(`Workflow "${id}" is not registered`) as unknown as HukukOSError;
}

function personaNotAllowedError(workflowId: string, persona: string): HukukOSError {
  return new (class extends Error {
    readonly code = 'PERSONA_NOT_ALLOWED';
    readonly statusCode = 403;
  })(`Persona "${persona}" is not allowed for workflow "${workflowId}"`) as unknown as HukukOSError;
}

function toHukukOSError(e: unknown): HukukOSError {
  if (e && typeof e === 'object' && 'code' in e && 'statusCode' in e) {
    return e as HukukOSError;
  }
  return new (class extends Error {
    readonly code = 'AGENT_ENGINE_ERROR';
    readonly statusCode = 500;
  })((e as Error)?.message ?? String(e)) as unknown as HukukOSError;
}

// ---------- Re-exports ----------

export type { AgentRun, AgentStep, RunStatus, Persona, StepKind } from './run.js';
export { isTerminalRunStatus } from './run.js';
export { z };
