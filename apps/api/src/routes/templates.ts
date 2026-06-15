import type { FastifyInstance } from 'fastify';
import { builtInTemplates } from '@hukukos/templates';

export async function registerTemplateRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/templates', async () => ({
    templates: builtInTemplates.map((t) => ({
      id: t.template_id,
      title: t.title,
      domain: t.domain,
      description: t.description,
      placeholders: t.required_fields,
    })),
  }));

  app.get<{ Params: { id: string } }>('/api/v1/templates/:id', async (req, reply) => {
    const t = builtInTemplates.find((x) => x.template_id === req.params.id);
    if (!t) return reply.code(404).send({ error: { code: 'NOT_FOUND' } });
    return t;
  });
}
