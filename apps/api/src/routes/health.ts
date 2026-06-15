import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { recordProcessMetrics, type MetricsRegistry } from '@hukukos/observability';
import type { AppContainer } from '../container.js';

async function databaseCheck(
  c: AppContainer,
): Promise<{ status: 'ok' | 'error' | 'skipped'; detail?: string }> {
  if (!c.db) return { status: 'skipped', detail: 'DATABASE_URL not configured' };

  try {
    await c.db.execute(sql`select 1`);
    return { status: 'ok' };
  } catch (err) {
    return {
      status: 'error',
      detail: err instanceof Error ? err.message : 'database check failed',
    };
  }
}

function renderMetrics(metrics: MetricsRegistry): string {
  recordProcessMetrics(metrics);
  return metrics.renderPrometheus();
}

export async function registerHealthRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  app.get('/health', { config: { public: true } }, async () => ({
    status: 'ok',
    service: 'hukukos-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
  }));

  app.get('/health/ready', { config: { public: true } }, async (_req, reply) => {
    const database = await databaseCheck(c);
    const checks = {
      api: { status: 'ok' as const },
      database,
      sources: { status: 'ok' as const, count: c.sources.list().length },
      agentEngine: { status: c.precedentRuns ? ('ok' as const) : ('degraded' as const) },
    };
    const isReady = database.status !== 'error';
    return reply.code(isReady ? 200 : 503).send({
      status: isReady ? 'ready' : 'degraded',
      checks,
    });
  });

  app.get('/metrics', { config: { public: true } }, async (_req, reply) =>
    reply.type('text/plain; version=0.0.4; charset=utf-8').send(renderMetrics(c.metrics)),
  );
}
