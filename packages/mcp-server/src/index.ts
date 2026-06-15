import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { buildMcpServerConfig } from './config.js';
import { createHukukosMcpServer } from './server.js';
import { createErrorTracker, createLogger, createMetrics } from '@hukukos/observability';
import { startHealthHttpServer } from './health-http.js';

export * from './server.js';
export * from './tools/index.js';
export * from './config.js';

export interface RunServerOptions {
  devHttp?: {
    listen: (port: number) => Promise<unknown> | unknown;
  };
}

export async function runServer(options: RunServerOptions = {}): Promise<void> {
  const cfg = buildMcpServerConfig();
  const logger = createLogger({ service: cfg.serviceName, level: cfg.logLevel });
  const metrics = createMetrics({ service: cfg.serviceName });
  const errorTracker = createErrorTracker({
    adapter: cfg.errorTrackingAdapter,
    dsn: cfg.errorTrackingDsn,
    service: cfg.serviceName,
    log: logger,
  });
  const { server } = createHukukosMcpServer({
    apiClient: {
      apiUrl: cfg.apiUrl,
      token: cfg.token,
      orgId: cfg.orgId,
      timeoutMs: cfg.httpTimeoutMs,
    },
    ratePerMinute: cfg.ratePerMinute,
    logger,
    metrics: cfg.metricsEnabled ? metrics : undefined,
    errorTracker,
  });

  if (cfg.devMode && options.devHttp) {
    await options.devHttp.listen(cfg.devPort);
  }

  await startHealthHttpServer({
    port: cfg.healthPort,
    serviceName: cfg.serviceName,
    metrics,
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
