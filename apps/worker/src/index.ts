import { Worker } from 'bullmq';
import { loadEnv } from './config.js';
import { QUEUE_NAMES } from './queue.js';
import { handleDocumentGeneration } from './processors/document-generation.js';
import { createLogger } from '@hukukos/observability';

async function main(): Promise<void> {
  const env = loadEnv();
  const log = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL });

  log.info({ concurrency: env.WORKER_CONCURRENCY, queue: QUEUE_NAMES.documentGeneration }, 'starting worker');

  // BullMQ accepts a URL or options object for the connection.
  const worker = new Worker(
    QUEUE_NAMES.documentGeneration,
    handleDocumentGeneration({ artifactDir: env.ARTIFACT_DIR, log }),
    { connection: { url: env.REDIS_URL }, concurrency: env.WORKER_CONCURRENCY },
  );

  worker.on('failed', (job, err) => {
    log.error({ jobId: job?.id, err: err.message }, 'job failed');
  });
  worker.on('completed', (job, result) => {
    log.info({ jobId: job.id, result }, 'job completed');
  });

  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, () => {
      log.info({ signal: sig }, 'shutting down worker');
      void worker.close().then(() => process.exit(0));
    });
  }
}

void main();
