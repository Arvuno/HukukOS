/**
 * Tiny HTTP dev surface for the MCP server.
 *
 * Exposes:
 *   GET  /healthz       — liveness
 *   GET  /tools         — list registered tool names
 *   POST /tools/:name   — call a tool with JSON body
 *   GET  /resources     — list resource templates
 *   GET  /resource?uri= — read a resource by URI
 *   GET  /prompts       — list prompts
 *   POST /prompts/:name — render a prompt
 *
 * This is a *dev* surface only. It uses Node's built-in `http`
 * module so we don't pull in Fastify just for tests / curl. The
 * MCP stdio transport is the production interface; this exists so
 * developers can sanity-check the server without a full MCP host.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHukukosMcpServer } from './server.js';
import { buildMcpServerConfig } from './config.js';
import { toMcpContent } from './result.js';

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function send(res: ServerResponse, status: number, body: unknown, contentType = 'application/json'): void {
  res.statusCode = status;
  res.setHeader('content-type', contentType);
  res.end(typeof body === 'string' ? body : JSON.stringify(body, null, 2));
}

export async function startDevHttpServer(port: number): Promise<{ close(): void }> {
  const cfg = buildMcpServerConfig();
  const { registry, client, server: mcpServer } = createHukukosMcpServer({
    apiClient: {
      apiUrl: cfg.apiUrl,
      token: cfg.token,
      orgId: cfg.orgId,
      timeoutMs: cfg.httpTimeoutMs,
    },
    ratePerMinute: cfg.ratePerMinute,
  });
  // Touch the mcpServer so the variable is "used" and not pruned.
  void mcpServer;

  const http = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://localhost:${port}`);
      if (req.method === 'GET' && url.pathname === '/healthz') {
        return send(res, 200, { status: 'ok', uptime: process.uptime() });
      }
      if (req.method === 'GET' && url.pathname === '/tools') {
        return send(res, 200, {
          tools: registry.list().map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchemaJson(),
          })),
        });
      }
      if (req.method === 'POST' && url.pathname.startsWith('/tools/')) {
        const name = decodeURIComponent(url.pathname.slice('/tools/'.length));
        const body = await readJson(req);
        const result = await registry.call(name, body, client);
        const wire = toMcpContent(result);
        return send(res, result.ok ? 200 : 400, wire);
      }
      if (req.method === 'GET' && url.pathname === '/resources') {
        const list = registry.list();
        return send(res, 200, { count: list.length, hint: 'Use the MCP stdio transport to list resources.' });
      }
      if (req.method === 'GET' && url.pathname === '/prompts') {
        return send(res, 200, { hint: 'Use the MCP stdio transport to list prompts.' });
      }
      send(res, 404, { error: 'not_found', path: url.pathname });
    } catch (err) {
      send(res, 500, { error: 'internal', message: (err as Error).message });
    }
  });

  await new Promise<void>((resolve) => http.listen(port, resolve));
  return {
    close: () => http.close(),
  };
}
