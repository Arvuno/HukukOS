/**
 * Retrieval route.
 *
 *   POST /v1/matters/:id/retrieve
 *
 * Performs a hybrid retrieval against the source registry + vector
 * store, scoped (optionally) to the matter and a list of source ids.
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContainer } from '../container.js';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';

const RetrieveBody = z.object({
  query: z.string().min(2).max(2_000),
  limit: z.coerce.number().int().min(1).max(20).default(5),
  sourceIds: z.array(z.string()).optional(),
  strategy: z.enum(['hybrid', 'lexical', 'semantic']).default('hybrid'),
});

const IdParams = z.object({ id: z.string().uuid() });

export async function registerRetrieveRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/retrieve',
    {
      preHandler: requirePermission('cases:read'),
      config: { public: false },
    },
    async (req) => {
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', RetrieveBody);
      c.log.info(
        {
          requestId: req.requestContext.requestId,
          matterId: id,
          query: body.query,
          limit: body.limit,
          strategy: body.strategy,
          sourceIds: body.sourceIds ?? [],
        },
        'retrieval run started',
      );
      const r = await c.retriever.retrieve({
        query: body.query,
        limit: body.limit,
        sourceIds: body.sourceIds,
      });
      const items = r.ok ? r.value : [];
      c.metrics.counter('retrieval_runs_total', 1, {
        strategy: body.strategy,
        result_count: items.length,
      });
      c.log.info(
        {
          requestId: req.requestContext.requestId,
          matterId: id,
          resultCount: items.length,
        },
        'retrieval run completed',
      );
      return { matterId: id, items };
    },
  );
}

export const RetrieveSchemas = { RetrieveBody, IdParams };
