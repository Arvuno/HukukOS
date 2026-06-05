import { z } from 'zod';
import { request } from './client';
import { type McpTokenCreate, McpTokenCreateResponse, McpTokenList } from './schemas/mcp-token';

export const mcpTokens = {
  list: (signal?: AbortSignal) => request(McpTokenList, 'GET', '/v1/mcp-tokens', undefined, { signal }),
  create: (body: z.infer<typeof McpTokenCreate>) =>
    request(McpTokenCreateResponse, 'POST', '/v1/mcp-tokens', body),
  revoke: (id: string) => request(z.never(), 'DELETE', `/v1/mcp-tokens/${id}`),
};
