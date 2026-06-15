import { z } from 'zod';

const Booleanish = z
  .union([z.literal('true'), z.literal('false'), z.boolean()])
  .transform((value) => (typeof value === 'boolean' ? value : value === 'true'));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  REDIS_URL: z.string().url().default('redis://localhost:6391/0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SERVICE_NAME: z.string().default('hukukos-worker'),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(2),
  ARTIFACT_DIR: z.string().default('./artifacts'),
  HEALTH_PORT: z.coerce.number().int().min(1).max(65535).default(8134),
  METRICS_ENABLED: Booleanish.default(true),
  ERROR_TRACKING_ADAPTER: z.enum(['noop', 'placeholder']).default('noop'),
  ERROR_TRACKING_DSN: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error('Invalid environment:', parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  return parsed.data;
}
