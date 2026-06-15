/**
 * Resources & Prompts (the resources half) — verify the resource
 * templates and URI handling.
 */
import { describe, it, expect, vi } from 'vitest';
import { RESOURCE_TEMPLATES, HUKUKOS_URI_SCHEMES } from '../src/resources.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createHukukosMcpServer } from '../src/server.js';
import { HukukosApiClient } from '../src/api-client.js';

const VALID = '11111111-1111-4111-8111-111111111111';

describe('Resource templates', () => {
  it('exposes 4 templates', () => {
    expect(RESOURCE_TEMPLATES).toHaveLength(4);
  });

  it('covers matters, documents, sources, templates', () => {
    const names = RESOURCE_TEMPLATES.map((t) => t.name).sort();
    expect(names).toEqual(['document', 'matter', 'source', 'template']);
  });

  it('all templates are hukukos:// URIs with an {id} placeholder', () => {
    for (const t of RESOURCE_TEMPLATES) {
      expect(t.uriTemplate.startsWith('hukukos://')).toBe(true);
      expect(t.uriTemplate).toMatch(/\{id\}/);
    }
  });

  it('HUKUKOS_URI_SCHEMES exposes 4 prefixes', () => {
    expect(Object.keys(HUKUKOS_URI_SCHEMES)).toHaveLength(4);
    expect(HUKUKOS_URI_SCHEMES.matter).toBe('hukukos://matters/');
  });
});

describe('Resource reading via MCP', () => {
  it('reads a matter resource', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ id: VALID, title: 'T', status: 'intake' }), { status: 200 }),
    );
    const apiClient = new HukukosApiClient({
      apiUrl: 'http://api.test:8132',
      token: 'hkmcp_testtoken1234567890',
      orgId: null,
      timeoutMs: 5_000,
      fetchImpl: fetchImpl as unknown as typeof fetch,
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
    const client = new Client({ name: 'test', version: '0.0.0' }, { capabilities: {} });
    const [t1, t2] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(t1), client.connect(t2)]);
    const r = await client.readResource({ uri: `hukukos://matters/${VALID}` });
    expect(r.contents).toHaveLength(1);
    const c = r.contents[0] as { uri: string; mimeType: string; text: string };
    expect(c.uri).toBe(`hukukos://matters/${VALID}`);
    expect(c.mimeType).toBe('application/json');
    const parsed = JSON.parse(c.text);
    expect(parsed.id).toBe(VALID);
  });

  it('returns an error resource for unsupported URI schemes', async () => {
    const apiClient = new HukukosApiClient({
      apiUrl: 'http://api.test:8132',
      token: 'hkmcp_testtoken1234567890',
      orgId: null,
      timeoutMs: 5_000,
    });
    const { server } = createHukukosMcpServer({
      apiClient: {
        apiUrl: apiClient.config.apiUrl,
        token: apiClient.config.token,
        orgId: apiClient.config.orgId,
        timeoutMs: apiClient.config.timeoutMs,
      },
    });
    const client = new Client({ name: 'test', version: '0.0.0' }, { capabilities: {} });
    const [t1, t2] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(t1), client.connect(t2)]);
    const r = await client.readResource({ uri: 'hukukos://unknown/foo' });
    expect(r.contents).toHaveLength(1);
    const c = r.contents[0] as { text: string };
    expect(c.text).toContain('Unsupported URI');
  });
});
