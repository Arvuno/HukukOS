/**
 * End-to-end server test using the SDK's InMemoryTransport.
 *
 * We pair two InMemoryTransports (one for client, one for server),
 * drive the public MCP protocol, and assert the wire format.
 */
import { describe, it, expect, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createHukukosMcpServer } from '../src/server.js';
import { HukukosApiClient } from '../src/api-client.js';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

async function makePair(fetchImpl?: typeof fetch) {
  const apiClient = new HukukosApiClient({
    apiUrl: 'http://api.test:8132',
    token: 'hkmcp_testtoken1234567890',
    orgId: null,
    timeoutMs: 5_000,
    fetchImpl,
  });
  const { server } = createHukukosMcpServer({
    apiClient: {
      apiUrl: apiClient.config.apiUrl,
      token: apiClient.config.token,
      orgId: apiClient.config.orgId,
      timeoutMs: apiClient.config.timeoutMs,
      fetchImpl: apiClient.config.fetchImpl,
    },
  });
  const client = new Client({ name: 'test-client', version: '0.0.0' }, { capabilities: {} });
  const [t1, t2] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(t1), client.connect(t2)]);
  return { server, client, apiClient };
}

describe('createHukukosMcpServer', () => {
  it('returns a Server, client, registry, and limiter', () => {
    const r = createHukukosMcpServer({
      apiClient: {
        apiUrl: 'http://api.test:8132',
        token: 'hkmcp_testtoken1234567890',
        orgId: null,
        timeoutMs: 5_000,
      },
    });
    expect(r.server).toBeDefined();
    expect(r.client).toBeDefined();
    expect(r.registry.list()).toHaveLength(15);
    expect(r.limiter).toBeDefined();
  });
});

describe('MCP end-to-end', () => {
  it('lists 15 tools', async () => {
    const { client } = await makePair();
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(15);
  });

  it('lists 4 resources templates', async () => {
    const { client } = await makePair();
    const { resourceTemplates } = await client.listResourceTemplates();
    expect(resourceTemplates).toHaveLength(4);
  });

  it('lists 5 prompts', async () => {
    const { client } = await makePair();
    const { prompts } = await client.listPrompts();
    expect(prompts).toHaveLength(5);
  });

  it('calls hukukos_create_matter and returns a structured envelope', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({ id: VALID_UUID, status: 'intake', createdAt: '2026-06-07T00:00:00Z' }),
        { status: 201 },
      ),
    );
    const { client } = await makePair(fetchImpl as unknown as typeof fetch);
    const r = await client.callTool({ name: 'hukukos_create_matter', arguments: { title: 'Test' } });
    expect(r.isError).toBeFalsy();
    const parsed = JSON.parse((r.content[0] as { text: string }).text);
    expect(parsed.ok).toBe(true);
    expect(parsed.data.id).toBe(VALID_UUID);
    expect(parsed.confidence).toBe(1);
  });

  it('returns isError for a 401 from the API', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED' } }), { status: 401 }),
    );
    const { client } = await makePair(fetchImpl as unknown as typeof fetch);
    const r = await client.callTool({ name: 'hukukos_get_matter', arguments: { id: VALID_UUID } });
    expect(r.isError).toBe(true);
    const parsed = JSON.parse((r.content[0] as { text: string }).text);
    expect(parsed.error.code).toBe('UNAUTHORIZED');
  });

  it('enforces the rate limit when exhausted', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ id: VALID_UUID, status: 'intake', createdAt: '2026-06-07T00:00:00Z' }), { status: 201 }),
    );
    const apiClient = new HukukosApiClient({
      apiUrl: 'http://api.test:8132',
      token: 'hkmcp_testtoken1234567890',
      orgId: null,
      timeoutMs: 5_000,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const { server, limiter } = createHukukosMcpServer({
      apiClient: {
        apiUrl: apiClient.config.apiUrl,
        token: apiClient.config.token,
        orgId: apiClient.config.orgId,
        timeoutMs: apiClient.config.timeoutMs,
        fetchImpl: apiClient.config.fetchImpl,
      },
    });
    // Pre-fill the bucket so the next call is rate-limited.
    limiter['buckets'].set('hkmcp_testto', { used: 10_000, resetAt: Date.now() + 60_000 });
    const mcpClient = new Client({ name: 'test-client', version: '0.0.0' }, { capabilities: {} });
    const [t1, t2] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(t1), mcpClient.connect(t2)]);
    const r = await mcpClient.callTool({ name: 'hukukos_create_matter', arguments: { title: 'Test' } });
    expect(r.isError).toBe(true);
    const parsed = JSON.parse((r.content[0] as { text: string }).text);
    expect(parsed.error.code).toBe('RATE_LIMITED');
  });
});
