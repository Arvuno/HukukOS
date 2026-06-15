#!/usr/bin/env node
/**
 * HukukOS MCP server — CLI entry point.
 *
 * This is what Claude Desktop (and other MCP hosts) launch. The
 * `main` field in `package.json` points at `dist/cli.js` so the
 * binary can be invoked as `hukukos-mcp-server` (after `pnpm
 * link`) or via `node dist/cli.js`.
 *
 * Environment:
 *   HUKUKOS_API_URL         (default: http://localhost:8132)
 *   HUKUKOS_MCP_TOKEN       (required, mint via POST /v1/mcp/tokens)
 *   HUKUKOS_MCP_ORG_ID      (optional)
 *   HUKUKOS_MCP_RATE_PER_MIN (default 120)
 *   HUKUKOS_MCP_HTTP_TIMEOUT_MS (default 30000)
 *   HUKUKOS_MCP_DEV         (default false; "true" enables a
 *                            dev HTTP listener on HUKUKOS_MCP_DEV_PORT)
 *   HUKUKOS_MCP_DEV_PORT    (default 8133)
 *   LOG_LEVEL               (default info)
 */
import { runServer } from './index.js';
import { loadMcpServerEnv } from './config.js';
import { startDevHttpServer } from './dev-http.js';

async function main(): Promise<void> {
  // Validate env up-front so the failure is loud.
  loadMcpServerEnv();

  const devMode = process.env['HUKUKOS_MCP_DEV'] === 'true';
  const devPort = Number(process.env['HUKUKOS_MCP_DEV_PORT'] ?? 8133);

  await runServer({
    devHttp: devMode ? { listen: async (p) => { await startDevHttpServer(p); } } : undefined,
  });

  // Keep the process alive in dev mode (the stdio transport blocks
  // on its own; in dev we want both transports up).
  if (devMode) {
    // eslint-disable-next-line no-console
    console.error(`[mcp-server] dev HTTP listening on :${devPort}`);
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[mcp-server] fatal:', err);
  process.exit(1);
});
