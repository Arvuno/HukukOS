import type { FastifyInstance } from 'fastify';

export async function registerHealthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({
    status: 'ok',
    service: 'hukukos-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
  }));

  app.get('/health/ready', async (_req, reply) => {
    // Liveness + readiness are intentionally identical in the shell.
    // Real readiness checks (DB, Redis, legal sources) live in /health/ready.
    return reply.code(200).send({ status: 'ready' });
  });
}
