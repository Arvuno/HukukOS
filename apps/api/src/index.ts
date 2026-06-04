import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import { loadEnv } from './config.js';
import { buildContainer } from './container.js';
import { registerHealthRoutes } from './routes/health.js';
import { registerSourceRoutes } from './routes/sources.js';
import { registerDraftRoutes } from './routes/draft.js';
import { registerTemplateRoutes } from './routes/templates.js';
import { HukukOSError } from '@hukukos/core';

async function main(): Promise<void> {
  const env = loadEnv();
  const c = buildContainer(env);

  const app = Fastify({
    logger: { level: env.LOG_LEVEL },
    disableRequestLogging: false,
    trustProxy: true,
  });

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.CORS_ORIGINS.split(',').map((s) => s.trim()),
    credentials: true,
  });
  await app.register(sensible);

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof HukukOSError) {
      return reply.code(err.statusCode).send({ error: err.toJSON() });
    }
    app.log.error({ err }, 'unhandled error');
    return reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Internal error' } });
  });

  await registerHealthRoutes(app);
  await registerSourceRoutes(app, c);
  await registerDraftRoutes(app, c);
  await registerTemplateRoutes(app);

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    c.log.info({ port: env.PORT, host: env.HOST }, 'HukukOS API listening');
  } catch (err) {
    c.log.error({ err }, 'failed to start');
    process.exit(1);
  }

  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, () => {
      c.log.info({ signal: sig }, 'shutting down');
      void app.close().then(() => process.exit(0));
    });
  }
}

void main();
