/**
 * MCP server factory.
 *
 * `createHukukosMcpServer` returns a configured `Server` plus a
 * `HukukosApiClient` and `ToolRegistry`. The server exposes:
 *   - 15 tools (matter, intake, retrieval, document, review)
 *   - 4 resources (hukukos://{matters,documents,sources,templates}/:id)
 *   - 5 prompts (citizen_intake, lawyer_review, precedent_research,
 *     petition_drafting, legal_source_validation)
 *
 * All tool calls:
 *   1) pass through a per-process sliding-window rate limiter
 *   2) validate input via Zod
 *   3) hit the HukukOS REST API (no business logic duplicated)
 *   4) return a structured `McpResult` envelope
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { HukukosApiClient, type HukukosApiClientConfig } from './api-client.js';
import { ToolRegistry, registerAllTools, zodToInputSchema } from './tools/index.js';
import { registerResources } from './resources.js';
import { registerPrompts } from './prompts.js';
import { SlidingWindowRateLimiter } from './rate-limit.js';
import { toMcpContent } from './result.js';
import type { ErrorTracker, MetricsRegistry } from '@hukukos/observability';

interface StructuredLogger {
  info(obj: object, msg?: string): void;
  error(obj: object, msg?: string): void;
}

export interface McpServerOptions {
  apiClient: HukukosApiClientConfig;
  /** Per-minute call cap. Defaults to apiClient config or 120. */
  ratePerMinute?: number;
  /** Identifier used as the rate-limit key (e.g. token prefix). */
  rateLimitKey?: string;
  /** Override logger. */
  log?: (msg: string, meta?: unknown) => void;
  logger?: StructuredLogger;
  metrics?: MetricsRegistry;
  errorTracker?: ErrorTracker;
}

export function createHukukosMcpServer(opts: McpServerOptions): {
  server: Server;
  client: HukukosApiClient;
  registry: ToolRegistry;
  limiter: SlidingWindowRateLimiter;
} {
  const client = new HukukosApiClient(opts.apiClient);
  const registry = new ToolRegistry();
  registerAllTools(registry);

  const limiter = new SlidingWindowRateLimiter(opts.ratePerMinute ?? 120, 60_000);
  const log = opts.log ?? (() => undefined);
  const rateKey = opts.rateLimitKey ?? opts.apiClient.token?.slice(0, 12) ?? 'anon';

  const server = new Server(
    { name: 'hukukos', version: '0.1.0' },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: registry.list().map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchemaJson(),
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const name = request.params.name;
    const rl = limiter.take(rateKey);
    if (!rl.ok) {
      opts.metrics?.counter('mcp_tool_calls_total', 1, { tool: name, status: 'rate_limited' });
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                ok: false,
                error: {
                  code: 'RATE_LIMITED',
                  message: `MCP rate limit exceeded (${rl.state.limit}/min). Try again in ${Math.max(
                    0,
                    rl.state.resetAt - Date.now(),
                  )}ms.`,
                },
                data: null,
                confidence: 0,
                warnings: [],
              },
              null,
              2,
            ),
          },
        ],
      };
    }
    const t0 = Date.now();
    const argKeys = Object.keys((request.params.arguments as object) ?? {});

    log(`mcp.call ${name}`, { args: argKeys });
    opts.logger?.info({ tool: name, args: argKeys }, 'mcp tool call started');

    try {
      const result = await registry.call(name, request.params.arguments, client);
      const durationMs = Date.now() - t0;
      opts.metrics?.counter('mcp_tool_calls_total', 1, {
        tool: name,
        status: result.ok ? 'ok' : 'error',
      });
      opts.metrics?.histogram('mcp_tool_duration_ms', durationMs, {
        tool: name,
        status: result.ok ? 'ok' : 'error',
      });
      log(`mcp.done ${name}`, { ok: result.ok, durationMs });
      opts.logger?.info({ tool: name, ok: result.ok, durationMs }, 'mcp tool call finished');
      return toMcpContent(result);
    } catch (err) {
      const durationMs = Date.now() - t0;
      opts.metrics?.counter('mcp_tool_calls_total', 1, { tool: name, status: 'exception' });
      opts.metrics?.histogram('mcp_tool_duration_ms', durationMs, {
        tool: name,
        status: 'exception',
      });
      opts.errorTracker?.captureException(err, {
        tags: { tool: name },
        extra: { durationMs, argKeys },
      });
      opts.logger?.error({ err, tool: name, durationMs }, 'mcp tool call crashed');
      throw err;
    }
  });

  registerResources(server, client);
  registerPrompts(server);

  return { server, client, registry, limiter };
}

// Re-export `zodToInputSchema` for tests that want to assert tool schemas.
export { zodToInputSchema };
