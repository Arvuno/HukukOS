/**
 * Precedent routes — search, analysis, memo, attach, feedback.
 *
 *   POST /v1/precedents/search                                (lawyer)
 *   POST /v1/matters/:id/precedent-analysis                   (lawyer)  creates AgentRun
 *   POST /v1/matters/:id/research-memo                        (lawyer)  creates AgentRun
 *   GET   /v1/matters/:id/precedents                          (lawyer)  list attached
 *   POST /v1/matters/:id/precedents/attach                    (lawyer)  write
 *   POST /v1/matters/:id/precedents/:precedentId/feedback     (lawyer)  write
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import type { AppContainer } from '../container.js';

const IdParams = z.object({ id: z.string().uuid() });
const PrecedentIdParams = z.object({ id: z.string().uuid(), precedentId: z.string().uuid() });

const SearchBody = z.object({
  query: z.string().min(2).max(2_000),
  court: z.literal('Yargıtay').default('Yargıtay'),
  chamber: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(1_000).default(0),
});

const PrecedentAnalysisBody = z.object({
  query: z.string().min(2).max(2_000).optional(),
  chamber: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

const ResearchMemoBody = z.object({
  title: z.string().max(500).optional(),
  topic: z.string().max(2_000).optional(),
  precedentIds: z.array(z.string().uuid()).optional(),
});

const AttachBody = z.object({
  precedentId: z.string().uuid(),
  note: z.string().max(2_000).optional(),
});

const FeedbackBody = z.object({
  useful: z.boolean(),
  note: z.string().max(2_000).optional(),
});

export async function registerPrecedentRoutes(
  app: FastifyInstance,
  c: AppContainer,
): Promise<void> {
  // ---- POST /v1/precedents/search ----
  app.post(
    '/v1/precedents/search',
    { preHandler: requirePermission('cases:read') },
    async (req, reply) => {
      const body = getValidated(req, 'body', SearchBody);
      // c.retriever is the HybridRetriever (always present in container).
      // It exposes a `retrieve(query)` method, not `search`.
      try {
        const r = await c.retriever.retrieve({
          query: body.query,
          limit: body.limit,
        });
        if (!r.ok) return { items: [], total: 0 };
        return { items: r.value, total: r.value.length };
      } catch (err) {
        req.log.warn({ err }, 'retriever.search failed');
        return reply.code(503).send({ code: 'NO_RETRIEVER', message: 'Retrieval failed' });
      }
    },
  );

  // ---- POST /v1/matters/:id/precedent-analysis ----
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/precedent-analysis',
    { preHandler: requirePermission('cases:read') },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', PrecedentAnalysisBody);
      // D.2 placeholder: defer to c.llm.run if exposed, otherwise 503.
      // D.3-D.5 wire the real engine wrapper and replace this call.
      const runFn = (c.llm as unknown as { run?: (req: unknown) => Promise<unknown> }).run;
      if (!runFn) {
        return reply.code(503).send({ code: 'NO_ENGINE', message: 'Agent engine not configured' });
      }
      const r = await runFn({ workflowId: 'precedent-analysis', matterId: id, input: body });
      return r;
    },
  );

  // ---- POST /v1/matters/:id/research-memo ----
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/research-memo',
    { preHandler: requirePermission('cases:read') },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', ResearchMemoBody);
      const runFn = (c.llm as unknown as { run?: (req: unknown) => Promise<unknown> }).run;
      if (!runFn) {
        return reply.code(503).send({ code: 'NO_ENGINE', message: 'Agent engine not configured' });
      }
      const r = await runFn({
        workflowId: 'research-memo',
        matterId: id,
        input: { matterId: id, ...body },
      });
      return r;
    },
  );

  // ---- GET /v1/matters/:id/precedents ----
  app.get<{ Params: { id: string } }>(
    '/v1/matters/:id/precedents',
    { preHandler: requirePermission('cases:read') },
    async (req) => {
      const { id } = getValidated(req, 'params', IdParams);
      if (!c.matterPrecedents) return { items: [] };
      const r = await c.matterPrecedents.listForMatter(id);
      return { items: r.ok ? r.value : [] };
    },
  );

  // ---- POST /v1/matters/:id/precedents/attach ----
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/precedents/attach',
    { preHandler: requirePermission('precedents:write') },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', AttachBody);
      const user = req.requestContext?.user;
      if (!c.matterPrecedents || !user) {
        return reply
          .code(503)
          .send({ code: 'NOT_CONFIGURED', message: 'Matter precedents repo or auth not configured' });
      }
      const r = await c.matterPrecedents.attach({
        matterId: id,
        precedentId: body.precedentId,
        addedBy: user.id,
        note: body.note,
      });
      if (!r.ok) return reply.code(500).send({ code: 'ATTACH_FAILED', message: r.error.message });
      return { matterId: id, precedentId: body.precedentId, attachedAt: r.value.attachedAt };
    },
  );

  // ---- POST /v1/matters/:id/precedents/:precedentId/feedback ----
  app.post<{ Params: { id: string; precedentId: string } }>(
    '/v1/matters/:id/precedents/:precedentId/feedback',
    { preHandler: requirePermission('precedents:write') },
    async (req, reply) => {
      const { id, precedentId } = getValidated(req, 'params', PrecedentIdParams);
      const body = getValidated(req, 'body', FeedbackBody);
      const user = req.requestContext?.user;
      if (!c.precedentFeedback || !user) {
        return reply
          .code(503)
          .send({ code: 'NOT_CONFIGURED', message: 'Feedback repo or auth not configured' });
      }
      const r = await c.precedentFeedback.upsert({
        matterId: id,
        precedentId,
        userId: user.id,
        useful: body.useful,
        note: body.note,
      });
      if (!r.ok) return reply.code(500).send({ code: 'FEEDBACK_FAILED', message: r.error.message });
      return { matterId: id, precedentId, useful: body.useful, createdAt: r.value.createdAt };
    },
  );
}

export const PrecedentSchemas = {
  SearchBody,
  PrecedentAnalysisBody,
  ResearchMemoBody,
  AttachBody,
  FeedbackBody,
  IdParams,
  PrecedentIdParams,
};
