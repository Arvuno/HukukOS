/**
 * Legacy (pre-v1) source routes.
 *
 *   GET /api/v1/sources         — list in-memory sources
 *   GET /api/v1/sources/search  — hybrid search via the retriever
 *
 * These are kept so existing tooling (CLI, web app) continues to
 * work while callers migrate to the v1 surface.
 */
import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../container.js';
import { z } from 'zod';

const SearchQuerySchema = z.object({
  query: z.string().min(2),
  limit: z.coerce.number().int().min(1).max(20).default(5),
  sourceIds: z.string().optional(),
});

export async function registerSourceRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get('/api/v1/sources', async () => ({
    sources: c.sources.list().map((s) => ({
      id: s.id,
      displayName: s.displayName,
      requiresNetwork: s.requiresNetwork,
    })),
  }));

  app.get('/api/v1/sources/search', async (req, reply) => {
    const parsed = SearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
    }
    const sourceIds = parsed.data.sourceIds ? parsed.data.sourceIds.split(',').map((s) => s.trim()) : undefined;
    const r = await c.retriever.retrieve({ query: parsed.data.query, limit: parsed.data.limit, sourceIds });
    return r;
  });
}
