import { Queue, type ConnectionOptions } from 'bullmq';
import IORedis, { type Redis } from 'ioredis';

export const QUEUE_NAMES = {
  documentGeneration: 'document-generation',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export interface DocumentGenerationJob {
  caseId?: string;
  templateId: string;
  values: Record<string, string>;
  citations: Array<{ id: string; label: string; quote: string; url?: string }>;
  filenameHint?: string;
}

export function createConnection(url: string): Redis {
  // BullMQ requires `maxRetriesPerRequest: null` and `enableReadyCheck: false`.
  return new IORedis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
}

export function createQueues(connection: ConnectionOptions): Record<QueueName, Queue> {
  return {
    [QUEUE_NAMES.documentGeneration]: new Queue(QUEUE_NAMES.documentGeneration, { connection }),
  };
}
