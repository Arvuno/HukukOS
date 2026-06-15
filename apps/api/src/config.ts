import { z } from 'zod';

const Booleanish = z
  .union([z.literal('true'), z.literal('false'), z.boolean()])
  .transform((value) => (typeof value === 'boolean' ? value : value === 'true'));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(8132),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().url().optional(),
  REDIS_URL: z.string().url().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:3145'),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_SECRET: z.string().min(32),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SERVICE_NAME: z.string().default('hukukos-api'),
  METRICS_ENABLED: Booleanish.default(true),
  REQUEST_LOG_ENABLED: Booleanish.default(true),
  ERROR_TRACKING_ADAPTER: z.enum(['noop', 'placeholder']).default('noop'),
  ERROR_TRACKING_DSN: z.string().optional(),
  LLM_PROVIDER: z.enum(['stub', 'anthropic', 'openai']).default('stub'),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  return parsed.data;
}

export function loadTestEnv(overrides: Partial<NodeJS.ProcessEnv> = {}): Env {
  const parsed = EnvSchema.safeParse({
    ...process.env,
    NODE_ENV: 'test',
    JWT_SECRET: 'test-jwt-secret-0000000000000000',
    REFRESH_TOKEN_SECRET: 'test-refresh-secret-000000000000',
    LLM_PROVIDER: 'stub',
    METRICS_ENABLED: true,
    REQUEST_LOG_ENABLED: false,
    ERROR_TRACKING_ADAPTER: 'noop',
    ...overrides,
  });
  if (!parsed.success) {
    throw new Error(
      `Invalid test environment configuration: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
    );
  }
  return parsed.data;
}
