import type { FastifyInstance } from 'fastify';
import type { AppContainer } from '../container.js';
import { LegalDraftAgent } from '@hukukos/agent-engine';
import { z } from 'zod';

const DraftSchema = z.object({
  query: z.string().min(3),
  maxPassages: z.coerce.number().int().min(1).max(20).default(5),
  preferredSources: z.array(z.string()).optional(),
});

export async function registerDraftRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  const agent = new LegalDraftAgent(c.sources, c.retriever, c.llm, c.log, { maxPassages: 5 });

  app.post('/api/v1/draft', async (req, reply) => {
    const parsed = DraftSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', details: parsed.error.flatten() } });
    }
    const r = await agent.run({
      query: parsed.data.query,
      maxPassages: parsed.data.maxPassages,
      preferredSources: parsed.data.preferredSources,
    });
    if (!r.ok) {
      return reply.code(r.error.statusCode).send({ error: r.error.toJSON() });
    }
    return r.value;
  });
}
