import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { LegalSourceRegistry } from '@hukukos/legal-sources';
import type { Retriever } from '@hukukos/rag';
import type { LlmProvider } from '@hukukos/agent-engine';
import { LegalDraftAgent } from '@hukukos/agent-engine';
import { builtInTemplates } from '@hukukos/templates';
import { createLogger } from '@hukukos/observability';

export interface McpServerDeps {
  sources: LegalSourceRegistry;
  retriever: Retriever;
  llm: LlmProvider;
}

export function createHukukosMcpServer(deps: McpServerDeps) {
  const log = createLogger({ service: 'mcp-server', level: (process.env['LOG_LEVEL'] as 'info') ?? 'info' });
  const agent = new LegalDraftAgent(deps.sources, deps.retriever, deps.llm, log, { maxPassages: 5 });

  const server = new Server(
    { name: 'hukukos', version: '0.1.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: 'hukukos_list_sources',
        description: 'List available Turkish legal source adapters and their reachability.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      },
      {
        name: 'hukukos_search',
        description: 'Search Turkish legal sources for a query and return grounded passages with citations.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query in Turkish.' },
            limit: { type: 'number', minimum: 1, maximum: 20, default: 5 },
            sourceIds: {
              type: 'array',
              items: { type: 'string' },
              description: 'Optional: restrict to specific source ids.',
            },
          },
          required: ['query'],
          additionalProperties: false,
        },
      },
      {
        name: 'hukukos_draft',
        description:
          'Produce a source-grounded legal draft answer to a question. ' +
          'Always returns a TASLAK (draft) — never final legal advice.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'User question in Turkish.' },
            maxPassages: { type: 'number', minimum: 1, maximum: 20, default: 5 },
          },
          required: ['query'],
          additionalProperties: false,
        },
      },
      {
        name: 'hukukos_list_templates',
        description: 'List the legal document templates available in HukukOS.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const a = (args ?? {}) as Record<string, unknown>;

    switch (name) {
      case 'hukukos_list_sources': {
        const items = deps.sources.list().map((s) => ({
          id: s.id,
          displayName: s.displayName,
          requiresNetwork: s.requiresNetwork,
        }));
        return { content: [{ type: 'text', text: JSON.stringify({ sources: items }, null, 2) }] };
      }

      case 'hukukos_search': {
        const query = String(a['query'] ?? '');
        const limit = typeof a['limit'] === 'number' ? a['limit'] : 5;
        const sourceIds = Array.isArray(a['sourceIds']) ? (a['sourceIds'] as string[]) : undefined;
        const r = await deps.retriever.retrieve({ query, limit, sourceIds });
        return { content: [{ type: 'text', text: JSON.stringify(r, null, 2) }] };
      }

      case 'hukukos_draft': {
        const query = String(a['query'] ?? '');
        const maxPassages = typeof a['maxPassages'] === 'number' ? a['maxPassages'] : 5;
        const r = await agent.run({ query, maxPassages });
        if (!r.ok) {
          return {
            isError: true,
            content: [{ type: 'text', text: JSON.stringify({ error: r.error.toJSON() }, null, 2) }],
          };
        }
        return { content: [{ type: 'text', text: JSON.stringify(r.value, null, 2) }] };
      }

      case 'hukukos_list_templates': {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                builtInTemplates.map((t) => ({
                  id: t.template_id,
                  title: t.title,
                  domain: t.domain,
                  description: t.description,
                })),
                null,
                2,
              ),
            },
          ],
        };
      }

      default:
        return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
    }
  });

  return { server, agent };
}

export async function runStdioServer(deps: McpServerDeps): Promise<void> {
  const { server } = createHukukosMcpServer(deps);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
