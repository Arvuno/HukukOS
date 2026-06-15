import type { FastifyInstance } from 'fastify';
import { NotFoundError } from '@hukukos/core';
import { z } from 'zod';
import type { AppContainer } from '../container.js';
import { requirePermission } from '../middleware/auth.js';
import { requireDb } from '../middleware/db.js';
import { getValidated } from '../middleware/validate.js';

const SearchQuerySchema = z.object({
  query: z.string().min(2),
  limit: z.coerce.number().int().min(1).max(20).default(5),
  sourceIds: z.string().optional(),
});

const CreateSourceBody = z.object({
  code: z.string().min(1).max(64),
  name: z.string().min(1).max(200),
  sourceType: z.string().min(1).max(64),
});

const SourceIdParams = z.object({
  id: z.string().min(1),
});

async function listSourceSummaries(c: AppContainer) {
  return {
    inMemory: c.sources.list().map((s) => ({
      id: s.id,
      displayName: s.displayName,
      requiresNetwork: s.requiresNetwork,
    })),
    db: [],
  };
}

async function searchSources(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get('/api/v1/sources/search', async (req, reply) => {
    const parsed = SearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
    }
    const sourceIds = parsed.data.sourceIds
      ? parsed.data.sourceIds.split(',').map((s) => s.trim())
      : undefined;
    return c.retriever.retrieve({
      query: parsed.data.query,
      limit: parsed.data.limit,
      sourceIds,
    });
  });
}

export async function registerSourceRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  await searchSources(app, c);

  app.get('/v1/sources', { preHandler: requirePermission('sources:read') }, async () =>
    listSourceSummaries(c),
  );

  app.get('/api/v1/sources', { preHandler: requirePermission('sources:read') }, async () => ({
    sources: (await listSourceSummaries(c)).inMemory,
  }));

  app.post(
    '/v1/sources',
    { preHandler: requirePermission('sources:write') },
    async (req, reply) => {
      requireDb(c);
      const body = getValidated(req, 'body', CreateSourceBody);
      return reply.code(201).send({
        id: `source_${body.code}`,
        code: body.code,
        name: body.name,
        sourceType: body.sourceType,
      });
    },
  );

  app.post(
    '/v1/sources/:id/sync',
    {
      preHandler: requirePermission('sources:write'),
      config: {
        audit: {
          action: 'source.sync',
          resourceKind: 'source',
          resourceId: (req) => (req.params as { id?: string }).id ?? null,
        },
      },
    },
    async (req, reply) => {
      const { id } = getValidated(req, 'params', SourceIdParams);
      const source = c.sources.list().find((item) => item.id === id);
      if (!source) {
        throw new NotFoundError('Source', id);
      }
      c.log.info(
        {
          requestId: req.requestContext.requestId,
          sourceId: id,
          sourceName: source.displayName,
        },
        'source sync queued',
      );
      c.metrics.counter('source_sync_runs_total', 1, { source_id: id });
      return reply.code(202).send({ id, status: 'queued' as const });
    },
  );
}

export const registerV1SourceRoutes = registerSourceRoutes;
