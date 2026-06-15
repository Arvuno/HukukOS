/**
 * Request-id middleware.
 *
 * Ensures every request has a stable `x-request-id` and exposes it on
 * `req.requestContext.requestId`. We honour the inbound header if the
 * caller already provided one (typical for service-to-service calls);
 * otherwise we generate a UUID.
 */
import type { FastifyInstance } from 'fastify';
import { newRequestId } from '@hukukos/observability';
import { REQUEST_ID_HEADER, emptyRequestContext } from './context.js';

export function registerRequestId(app: FastifyInstance): void {
  app.decorateRequest('requestContext', undefined as never);
  app.addHook('onRequest', async (req, reply) => {
    const incoming = req.headers[REQUEST_ID_HEADER];
    const id = typeof incoming === 'string' && incoming.length > 0 ? incoming : newRequestId();
    req.requestContext = {
      ...emptyRequestContext(),
      ...(req.requestContext ?? {}),
      requestId: id,
      startedAt: Date.now(),
    };
    reply.header(REQUEST_ID_HEADER, id);
  });
}
