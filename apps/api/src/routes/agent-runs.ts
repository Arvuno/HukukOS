/**
 * Agent-run routes.
 *
 *   POST /v1/matters/:id/agent-runs              — start a workflow run
 *   GET  /v1/matters/:id/agent-runs              — list runs for a matter
 *   GET  /v1/agent-runs/:id                      — fetch a run + steps
 *   POST /v1/agent-runs/:id/restart-from-step    — restart from a given step
 *   GET  /v1/agent-runs/:id/events               — Server-Sent Events stream
 *
 * The in-memory run store is the engine's default. When a real
 * `AgentRunStore` implementation (Postgres) is wired in, only
 * `buildEngine` needs to change.
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  AgentEngine,
  InMemoryAgentRunStore,
  createBundledWorkflowRegistry,
  createBuiltInToolRegistry,
  KNOWN_PERSONAS,
  isTerminalRunStatus,
  type Persona,
  type AgentRun,
  type AgentEngineEvent,
} from '@hukukos/agent-engine';
import { NotFoundError } from '@hukukos/core';
import type { AppContainer } from '../container.js';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import { getLegalMatter } from '@hukukos/database';

// ---------- Schemas ----------

const StartRunBody = z.object({
  persona: z.enum(KNOWN_PERSONAS),
  workflow: z.string().min(1),
  input: z.unknown().default({}),
  config: z.record(z.string(), z.unknown()).optional(),
});

const IdParams = z.object({ id: z.string().min(1).max(128) });

const RestartFromStepBody = z.object({
  stepId: z.string().min(1),
});

// ---------- Engine factory ----------

interface EngineHandle {
  engine: AgentEngine;
  store: InMemoryAgentRunStore;
  runs: Map<string, AgentRun>;
}

function buildEngine(c: AppContainer): EngineHandle {
  const store = new InMemoryAgentRunStore();
  const engine = new AgentEngine({
    llm: c.llm,
    tools: createBuiltInToolRegistry(),
    workflows: createBundledWorkflowRegistry(),
    store,
    logger: c.log,
  });
  return { engine, store, runs: new Map<string, AgentRun>() };
}

function ensureEngine(c: AppContainer): EngineHandle {
  const existing = (c as AppContainer & { __agentEngine?: EngineHandle }).__agentEngine;
  if (existing) return existing;
  const handle = buildEngine(c);
  (c as AppContainer & { __agentEngine?: EngineHandle }).__agentEngine = handle;
  return handle;
}

// ---------- Helpers ----------

function publicRun(run: AgentRun) {
  // Strip large/sensitive fields from the response.
  return {
    id: run.id,
    matterId: run.matterId,
    persona: run.persona,
    workflow: run.workflow,
    status: run.status,
    inputSnapshot: run.inputSnapshot,
    outputSnapshot: run.outputSnapshot,
    warnings: run.warnings,
    errors: run.errors,
    confidence: run.confidence,
    createdAt: run.createdAt,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    updatedAt: run.updatedAt,
    steps: run.steps.map((s) => ({
      id: s.id,
      index: s.index,
      kind: s.kind,
      label: s.label,
      status: s.status,
      startedAt: s.startedAt,
      finishedAt: s.finishedAt,
      durationMs: s.durationMs,
      error: s.error,
      tags: s.tags,
      warnings: s.warnings,
      confidence: s.confidence,
    })),
  };
}

// ---------- Routes ----------

export async function registerAgentRunRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  const handle = ensureEngine(c);

  // POST /v1/matters/:id/agent-runs
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/agent-runs',
    {
      preHandler: requirePermission('cases:write'),
      config: {
        audit: {
          action: 'agent.run.start',
          resourceKind: 'agent_run',
          resourceId: (_req, payload) => {
            if (typeof payload === 'object' && payload && 'id' in payload) {
              const v = (payload as { id?: unknown }).id;
              return typeof v === 'string' ? v : null;
            }
            return null;
          },
          details: (req) => {
            const p = (req.params as { id?: string }).id ?? '';
            return { matterId: p };
          },
        },
      },
    },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', StartRunBody);
      if (c.db) {
        const m = await getLegalMatter(c.db as never, id);
        if (!m.ok) throw m.error;
      }
      const r = await handle.engine.run({
        matterId: id,
        persona: body.persona as Persona,
        workflow: body.workflow,
        input: body.input,
        config: body.config,
      });
      if (!r.ok) throw r.error;
      handle.runs.set(r.value.id, r.value);
      c.metrics.counter('agent_runs_total', 1, {
        workflow: body.workflow,
        persona: body.persona,
        source: 'api',
      });
      c.log.info(
        {
          requestId: req.requestContext.requestId,
          runId: r.value.id,
          matterId: id,
          workflow: body.workflow,
          persona: body.persona,
        },
        'agent run started',
      );
      return reply.code(202).send(publicRun(r.value));
    },
  );

  // GET /v1/matters/:id/agent-runs
  app.get<{ Params: { id: string } }>(
    '/v1/matters/:id/agent-runs',
    { preHandler: requirePermission('cases:read') },
    async (req) => {
      const { id } = getValidated(req, 'params', IdParams);
      const items = Array.from(handle.runs.values())
        .filter((r) => r.matterId === id)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .map(publicRun);
      return { items };
    },
  );

  // GET /v1/agent-runs/:id
  app.get<{ Params: { id: string } }>(
    '/v1/agent-runs/:id',
    { preHandler: requirePermission('cases:read') },
    async (req) => {
      const { id } = getValidated(req, 'params', IdParams);
      const run = handle.runs.get(id);
      if (!run) throw new NotFoundError('AgentRun', id);
      return publicRun(run);
    },
  );

  // POST /v1/agent-runs/:id/restart-from-step
  // Starts a new run on the same matter / persona / workflow as `prev`,
  // with `config.restartFromStepId` set so the engine skips already-done
  // steps. The new run is registered in `handle.runs` exactly like a
  // freshly-started run, and the response is the public-run shape.
  app.post<{ Params: { id: string }; Body: { stepId: string } }>(
    '/v1/agent-runs/:id/restart-from-step',
    {
      preHandler: requirePermission('cases:write'),
      config: {
        audit: {
          action: 'agent.run.restart',
          resourceKind: 'agent_run',
          resourceId: (_req, payload) => {
            if (typeof payload === 'object' && payload && 'id' in payload) {
              const v = (payload as { id?: unknown }).id;
              return typeof v === 'string' ? v : null;
            }
            return null;
          },
          details: (req) => {
            const id = (req.params as { id?: string }).id ?? '';
            const body = (req.body as { stepId?: string } | undefined) ?? undefined;
            return { runId: id, stepId: body?.stepId ?? '' };
          },
        },
      },
    },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', RestartFromStepBody);
      const prev = handle.runs.get(id);
      if (!prev) throw new NotFoundError('AgentRun', id);
      const r = await handle.engine.run({
        matterId: prev.matterId,
        persona: prev.persona as Persona,
        workflow: prev.workflow,
        input: prev.inputSnapshot?.value ?? {},
        config: { ...(prev.metadata ?? {}), restartFromStepId: body.stepId },
      });
      if (!r.ok) throw r.error;
      handle.runs.set(r.value.id, r.value);
      c.metrics.counter('agent_runs_total', 1, {
        workflow: prev.workflow,
        persona: String(prev.persona),
        source: 'api_restart',
      });
      c.log.info(
        {
          requestId: req.requestContext.requestId,
          previousRunId: prev.id,
          runId: r.value.id,
          matterId: prev.matterId,
          workflow: prev.workflow,
          restartFromStepId: body.stepId,
        },
        'agent run restarted',
      );
      return reply.code(202).send(publicRun(r.value));
    },
  );

  // GET /v1/agent-runs/:id/events  (SSE)
  app.get<{ Params: { id: string } }>(
    '/v1/agent-runs/:id/events',
    {
      preHandler: requirePermission('cases:read'),
      config: { public: false },
    },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const run = handle.runs.get(id);
      if (!run) throw new NotFoundError('AgentRun', id);

      reply.raw.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache, no-transform',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
      });

      const send = (event: AgentEngineEvent): void => {
        try {
          reply.raw.write(`event: ${event.type}\n`);
          reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
        } catch {
          // Socket closed — nothing to do.
        }
      };

      // Replay prior events (we have only the run summary in memory
      // so we emit a synthetic `run:status` snapshot, then stream live).
      send({ type: 'run:status', at: new Date().toISOString(), runId: run.id, status: run.status });
      send({ type: 'run:finished', at: run.finishedAt ?? new Date().toISOString(), run });

      if (isTerminalRunStatus(run.status)) {
        reply.raw.end();
        return reply;
      }

      // Subscribe to new events. The emitter is process-global so we
      // forward every event that belongs to this run.
      const unsubscribe = handle.engine.emitter.subscribe((e) => {
        if ('runId' in e && e.runId !== run.id) return;
        if (e.type === 'run:created' && e.run.id !== run.id) return;
        send(e);
      });

      const keepAlive = setInterval(() => {
        try {
          reply.raw.write(`: keep-alive\n\n`);
        } catch {
          /* socket closed */
        }
      }, 15_000);

      req.raw.on('close', () => {
        clearInterval(keepAlive);
        unsubscribe();
        try {
          reply.raw.end();
        } catch {
          /* already closed */
        }
      });

      // Tell Fastify we are handling the response ourselves.
      return reply;
    },
  );

  // Helper used by the audit hook — return type narrowed.
  if (handle.engine === null) {
    throw new Error('engine failed to initialise');
  }
}

export const AgentRunSchemas = { StartRunBody, IdParams, RestartFromStepBody };
