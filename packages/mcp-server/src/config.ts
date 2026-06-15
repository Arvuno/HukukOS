/**
 * MCP server environment configuration.
 *
 * The MCP server is a thin pass-through to the HukukOS REST API
 * (`@hukukos/api`). It reads its config from environment variables
 * so the same binary works in:
 *   - production (Claude Desktop, container)
 *   - local dev mode (CLI driven by `pnpm --filter @hukukos/mcp-server dev`)
 *   - tests (overrides via `loadMcpServerConfig({ ... })`).
 *
 * Security: secrets are never logged. `MCP_TOKEN` is redacted by
 * `redactConfig()` before being emitted in startup banners.
 */
import { z } from 'zod';

const Booleanish = z
  .union([z.literal('true'), z.literal('false'), z.boolean()])
  .transform((value) => (typeof value === 'boolean' ? value : value === 'true'));

const EnvSchema = z.object({
  /** Base URL of the HukukOS API. No trailing slash. */
  HUKUKOS_API_URL: z.string().url().default('http://localhost:8132'),
  /**
   * MCP bearer token. Minted via `POST /v1/mcp/tokens` on the API.
   * Never echoed back in logs or error messages.
   */
  HUKUKOS_MCP_TOKEN: z.string().min(8).optional(),
  /**
   * Per-process call rate limit (calls / minute). A safety net on
   * top of any API-side rate limiting; returns structured 429 from
   * the tool, never throws.
   */
  HUKUKOS_MCP_RATE_PER_MIN: z.coerce.number().int().min(1).max(10_000).default(120),
  /** Per-call HTTP timeout in milliseconds. */
  HUKUKOS_MCP_HTTP_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(30_000),
  /**
   * Optional explicit organization id. When set, every call passes
   * `X-Organization-Id`. When unset, the token's own org scope is used.
   */
  HUKUKOS_MCP_ORG_ID: z.string().uuid().optional(),
  /** Log level for the MCP server's own logger (not the API's). */
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Service name (used in structured logs only). */
  SERVICE_NAME: z.string().default('hukukos-mcp-server'),
  /**
   * Local dev mode. When `true`, the server exposes an additional
   * HTTP transport on `HUKUKOS_MCP_DEV_PORT` for browser / curl
   * testing. Stdio transport is always started.
   */
  HUKUKOS_MCP_DEV: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .transform((value) => (typeof value === 'boolean' ? value : value === 'true'))
    .default(false),
  HUKUKOS_MCP_DEV_PORT: z.coerce.number().int().min(1).max(65535).default(8133),
  HUKUKOS_MCP_HEALTH_PORT: z.coerce.number().int().min(1).max(65535).default(8135),
  METRICS_ENABLED: Booleanish.default(true),
  ERROR_TRACKING_ADAPTER: z.enum(['noop', 'placeholder']).default('noop'),
  ERROR_TRACKING_DSN: z.string().optional(),
});

export type McpServerEnv = z.infer<typeof EnvSchema>;

/** Read & validate config from `process.env`. */
export function loadMcpServerEnv(): McpServerEnv {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error(
      'Invalid MCP server environment configuration:',
      parsed.error.flatten().fieldErrors,
    );
    throw new Error('Invalid MCP server env');
  }
  return parsed.data;
}

/** Test/dev helper: build a config from an in-memory object. */
export function buildMcpServerConfig(overrides: Partial<NodeJS.ProcessEnv> = {}): {
  apiUrl: string;
  token: string | null;
  orgId: string | null;
  ratePerMinute: number;
  httpTimeoutMs: number;
  logLevel: McpServerEnv['LOG_LEVEL'];
  serviceName: string;
  devMode: boolean;
  devPort: number;
  healthPort: number;
  metricsEnabled: boolean;
  errorTrackingAdapter: 'noop' | 'placeholder';
  errorTrackingDsn?: string;
} {
  process.env = { ...process.env, ...overrides };
  const env = loadMcpServerEnv();
  return {
    apiUrl: env.HUKUKOS_API_URL.replace(/\/$/, ''),
    token: env.HUKUKOS_MCP_TOKEN ?? null,
    orgId: env.HUKUKOS_MCP_ORG_ID ?? null,
    ratePerMinute: env.HUKUKOS_MCP_RATE_PER_MIN,
    httpTimeoutMs: env.HUKUKOS_MCP_HTTP_TIMEOUT_MS,
    logLevel: env.LOG_LEVEL,
    serviceName: env.SERVICE_NAME,
    devMode: env.HUKUKOS_MCP_DEV,
    devPort: env.HUKUKOS_MCP_DEV_PORT,
    healthPort: env.HUKUKOS_MCP_HEALTH_PORT,
    metricsEnabled: env.METRICS_ENABLED,
    errorTrackingAdapter: env.ERROR_TRACKING_ADAPTER,
    errorTrackingDsn: env.ERROR_TRACKING_DSN,
  };
}

/** Strip secrets for logging. */
export function redactConfig(cfg: {
  apiUrl: string;
  token: string | null;
  orgId: string | null;
  ratePerMinute: number;
  httpTimeoutMs: number;
  logLevel: string;
  serviceName: string;
  devMode: boolean;
  devPort: number;
  healthPort: number;
  metricsEnabled: boolean;
  errorTrackingAdapter: string;
  errorTrackingDsn?: string;
}): Record<string, unknown> {
  return {
    apiUrl: cfg.apiUrl,
    token: cfg.token ? `${cfg.token.slice(0, 8)}…(redacted)` : null,
    orgId: cfg.orgId,
    ratePerMinute: cfg.ratePerMinute,
    httpTimeoutMs: cfg.httpTimeoutMs,
    logLevel: cfg.logLevel,
    serviceName: cfg.serviceName,
    devMode: cfg.devMode,
    devPort: cfg.devPort,
    healthPort: cfg.healthPort,
    metricsEnabled: cfg.metricsEnabled,
    errorTrackingAdapter: cfg.errorTrackingAdapter,
    errorTrackingDsn: cfg.errorTrackingDsn ? '(redacted)' : undefined,
  };
}
