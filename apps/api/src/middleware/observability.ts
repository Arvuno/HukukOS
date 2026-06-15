import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AppContainer } from '../container.js';

function routeLabel(req: FastifyRequest): string {
  return req.routeOptions?.url ?? req.url.split('?')[0] ?? 'unknown';
}

export function registerObservability(app: FastifyInstance, c: AppContainer): void {
  app.addHook('onResponse', async (req, reply) => {
    const durationMs = Date.now() - (req.requestContext?.startedAt ?? Date.now());
    const route = routeLabel(req);
    const tags = {
      method: req.method,
      route,
      status_code: String(reply.statusCode),
    };

    if (c.env.METRICS_ENABLED) {
      c.metrics.counter('http_requests_total', 1, tags);
      c.metrics.histogram('http_request_duration_ms', durationMs, tags);
    }

    if (c.env.REQUEST_LOG_ENABLED) {
      c.log.info(
        {
          requestId: req.requestContext?.requestId,
          method: req.method,
          route,
          statusCode: reply.statusCode,
          durationMs,
          userId: req.requestContext?.user?.id ?? null,
          organizationId: req.requestContext?.organizationId ?? null,
          remoteAddress: req.ip,
        },
        'request completed',
      );
    }
  });
}
