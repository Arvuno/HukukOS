import { createServer } from 'node:http';
import { recordProcessMetrics, type MetricsRegistry } from '@hukukos/observability';

export async function startHealthHttpServer(options: {
  port: number;
  serviceName: string;
  metrics: MetricsRegistry;
}): Promise<{ close(): void }> {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${options.port}`);

    if (req.method === 'GET' && url.pathname === '/health') {
      res.statusCode = 200;
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          status: 'ok',
          service: options.serviceName,
          uptimeSeconds: Math.floor(process.uptime()),
        }),
      );
      return;
    }

    if (req.method === 'GET' && url.pathname === '/metrics') {
      recordProcessMetrics(options.metrics);
      res.statusCode = 200;
      res.setHeader('content-type', 'text/plain; version=0.0.4; charset=utf-8');
      res.end(options.metrics.renderPrometheus());
      return;
    }

    res.statusCode = 404;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ error: 'not_found' }));
  });

  await new Promise<void>((resolve) => server.listen(options.port, resolve));

  return {
    close: () => server.close(),
  };
}
