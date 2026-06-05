import { z } from 'zod';
import { request } from './client';
import { type McpTokenCreate, McpTokenCreateResponse, McpTokenList } from './schemas/mcp-token';

export const mcpTokens = {
  list: (signal?: AbortSignal) => request(McpTokenList, 'GET', '/mcp-tokens', undefined, { signal }),
  create: (body: z.infer<typeof McpTokenCreate>) =>
    request(McpTokenCreateResponse, 'POST', '/mcp-tokens', body),
  revoke: (id: string) => request(z.never(), 'DELETE', `/mcp-tokens/${id}`),
};
