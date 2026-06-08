/**
 * Build a fully wired Fastify app for tests and for ad-hoc use.
 *
 * Re-exported from `./index.ts` so production boot and test boot use
 * the exact same wiring.
 */
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import { HukukOSError } from '@hukukos/core';
import type { Env } from './config.js';
import { buildContainer, type AppContainer } from './container.js';
import {
  registerRequestId,
  registerAuth,
  registerAudit,
  registerErrorHandler,
  registerRateLimit,
  type AuditService,
} from './middleware/index.js';

import { registerHealthRoutes } from './routes/health.js';
import { registerSourceRoutes } from './routes/sources-legacy.js';
import { registerDraftRoutes } from './routes/draft.js';
import { registerTemplateRoutes } from './routes/templates.js';
import { registerMatterRoutes } from './routes/matters.js';
import { registerAgentRunRoutes } from './routes/agent-runs.js';
import { registerRetrieveRoutes } from './routes/retrieve.js';
import { registerDocumentRoutes } from './routes/documents.js';
import { registerV1SourceRoutes } from './routes/sources.js';
import { registerAuditLogRoutes } from './routes/audit-logs.js';
import { registerMcpTokenRoutes } from './routes/mcp-tokens.js';
import { registerOpenApiRoutes } from './openapi/routes.js';
import { registerPrecedentRoutes } from './routes/precedents.js';

export interface BuildAppOptions {
  env: Env;
  /** Override or augment the container before routes are registered. */
  containerPatch?: (c: AppContainer) => AppContainer;
  /** Replace the audit service. Tests pass a noop / capturing stub. */
  audit?: AuditService;
  /** Skip the security plugins (helmet/cors) for tests where they get in the way. */
  skipSecurityPlugins?: boolean;
}

export async function buildApp(opts: BuildAppOptions): Promise<{ app: FastifyInstance; container: AppContainer }> {
  const c0 = buildContainer(opts.env);
  const c = opts.containerPatch ? opts.containerPatch(c0) : c0;
  if (opts.audit) c.audit = opts.audit;

  const app = Fastify({
    logger: false, // Tests want silence; pass `LOG_LEVEL=info` for dev runs.
    disableRequestLogging: true,
    trustProxy: true,
  });

  registerRequestId(app);
  registerAuth(app, { placeholder: true });
  registerRateLimit(app, { budgetPerMinute: 10_000, includeAnonymous: false });
  registerAudit(app, c.audit);
  registerErrorHandler(app);

  if (!opts.skipSecurityPlugins) {
    await app.register(helmet, { contentSecurityPolicy: false });
    await app.register(cors, {
      origin: opts.env.CORS_ORIGINS.split(',').map((s) => s.trim()),
      credentials: true,
    });
    await app.register(sensible);
  }

  await registerHealthRoutes(app);
  await registerSourceRoutes(app, c);
  await registerDraftRoutes(app, c);
  await registerTemplateRoutes(app);
  await registerOpenApiRoutes(app);
  await registerMatterRoutes(app, c);
  await registerAgentRunRoutes(app, c);
  await registerRetrieveRoutes(app, c);
  await registerDocumentRoutes(app, c);
  await registerV1SourceRoutes(app, c);
  await registerAuditLogRoutes(app, c);
  await registerMcpTokenRoutes(app, c);
  await registerPrecedentRoutes(app, c);

  return { app, container: c };
}

// Suppress unused-import in some build configs.
export { HukukOSError };
