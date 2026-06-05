import type { McpTokenT } from '@/lib/api/schemas/mcp-token';

export const mcpTokenFixtures: McpTokenT[] = [
  {
    id: 'tok_1',
    label: 'Claude Code',
    prefix: 'hkos_8a3f',
    scopes: ['matters:read', 'documents:read', 'agent-runs:read'],
    createdAt: '2026-05-20T10:00:00.000+03:00',
    lastUsedAt: '2026-06-04T18:00:00.000+03:00',
  },
  {
    id: 'tok_2',
    label: 'Masaüstü test',
    prefix: 'hkos_19bc',
    scopes: ['matters:read'],
    createdAt: '2026-04-02T10:00:00.000+03:00',
  },
];
