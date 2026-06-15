import { Worker } from 'bullmq';
import { loadEnv } from './config.js';
import { QUEUE_NAMES } from './queue.js';
import { handleDocumentGeneration } from './processors/document-generation.js';
import { createErrorTracker, createLogger, createMetrics } from '@hukukos/observability';
import { startHealthServer } from './health-server.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const log = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL });
  const metrics = createMetrics({ service: env.SERVICE_NAME });
  const errorTracker = createErrorTracker({
    adapter: env.ERROR_TRACKING_ADAPTER,
    dsn: env.ERROR_TRACKING_DSN,
    service: env.SERVICE_NAME,
    log,
  });
  const healthServer = await startHealthServer({
    port: env.HEALTH_PORT,
    service: env.SERVICE_NAME,
    metrics,
  });

  log.info(
    {
      concurrency: env.WORKER_CONCURRENCY,
      queue: QUEUE_NAMES.documentGeneration,
      healthPort: env.HEALTH_PORT,
    },
    'starting worker',
  );

  // BullMQ accepts a URL or options object for the connection.
  const worker = new Worker(
    QUEUE_NAMES.documentGeneration,
    handleDocumentGeneration({ artifactDir: env.ARTIFACT_DIR, log }),
    { connection: { url: env.REDIS_URL }, concurrency: env.WORKER_CONCURRENCY },
  );

  worker.on('failed', (job, err) => {
    metrics.counter('worker_jobs_total', 1, {
      queue: QUEUE_NAMES.documentGeneration,
      status: 'failed',
    });
    if (job?.processedOn && job.finishedOn) {
      metrics.histogram('worker_job_duration_ms', job.finishedOn - job.processedOn, {
        queue: QUEUE_NAMES.documentGeneration,
        status: 'failed',
      });
    }
    errorTracker.captureException(err, {
      extra: { jobId: job?.id ? String(job.id) : undefined, queue: QUEUE_NAMES.documentGeneration },
      tags: { queue: QUEUE_NAMES.documentGeneration, status: 'failed' },
    });
    log.error({ jobId: job?.id, err: err.message }, 'job failed');
  });
  worker.on('completed', (job, result) => {
    metrics.counter('worker_jobs_total', 1, {
      queue: QUEUE_NAMES.documentGeneration,
      status: 'completed',
    });
    if (job.processedOn && job.finishedOn) {
      metrics.histogram('worker_job_duration_ms', job.finishedOn - job.processedOn, {
        queue: QUEUE_NAMES.documentGeneration,
        status: 'completed',
      });
    }
    log.info({ jobId: job.id, result }, 'job completed');
  });

  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, () => {
      log.info({ signal: sig }, 'shutting down worker');
      healthServer.close();
      void worker.close().then(() => process.exit(0));
    });
  }
}

void main();
