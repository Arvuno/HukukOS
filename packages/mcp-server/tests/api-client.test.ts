import { describe, it, expect, vi, beforeEach } from 'vitest';
import { HukukosApiClient, ApiClientError, passagesToCitations } from '../src/api-client.js';

function makeClient(responses: Array<{ status: number; body: unknown }>): {
  client: HukukosApiClient;
  calls: Array<{ url: string; init: RequestInit }>;
} {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  let i = 0;
  const fetchImpl = vi.fn(async (url: string, init: RequestInit): Promise<Response> => {
    calls.push({ url, init });
    const r = responses[i++] ?? { status: 200, body: {} };
    return new Response(JSON.stringify(r.body), { status: r.status });
  });
  const client = new HukukosApiClient({
    apiUrl: 'http://api.test:8132',
    token: 'hkmcp_testtoken1234567890',
    orgId: '00000000-0000-0000-0000-000000000001',
    timeoutMs: 5_000,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });
  return { client, calls };
}

describe('HukukosApiClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('createMatter POSTs to /v1/matters with the bearer token', async () => {
    const { client, calls } = makeClient([{ status: 201, body: { id: 'm1', status: 'intake' } }]);
    const m = await client.createMatter({ title: 'Test matter' });
    expect(m.id).toBe('m1');
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('http://api.test:8132/v1/matters');
    expect((calls[0].init.headers as Record<string, string>)['authorization']).toBe('Bearer hkmcp_testtoken1234567890');
    expect((calls[0].init.headers as Record<string, string>)['x-organization-id']).toBe('00000000-0000-0000-0000-000000000001');
    expect(calls[0].init.method).toBe('POST');
  });

  it('getMatter encodes the id in the URL', async () => {
    const { client, calls } = makeClient([{ status: 200, body: { id: 'm1' } }]);
    await client.getMatter('m-1/with/slashes');
    expect(calls[0].url).toBe('http://api.test:8132/v1/matters/m-1%2Fwith%2Fslashes');
  });

  it('updateMatter PATCHes with the new DSL', async () => {
    const { client, calls } = makeClient([{ status: 200, body: { id: 'm1' } }]);
    await client.updateMatter('m1', { structuredDslJson: { foo: 1 } });
    expect(calls[0].init.method).toBe('PATCH');
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ structuredDslJson: { foo: 1 } });
  });

  it('listMatters serialises query params', async () => {
    const { client, calls } = makeClient([{ status: 200, body: { items: [] } }]);
    await client.listMatters({ status: 'intake', limit: 5 });
    expect(calls[0].url).toContain('status=intake');
    expect(calls[0].url).toContain('limit=5');
  });

  it('throws ApiClientError on 4xx', async () => {
    const { client } = makeClient([
      { status: 404, body: { error: { code: 'NOT_FOUND', message: 'no' } } },
      { status: 404, body: { error: { code: 'NOT_FOUND', message: 'no' } } },
    ]);
    await expect(client.getMatter('m1')).rejects.toBeInstanceOf(ApiClientError);
    await expect(client.getMatter('m1')).rejects.toMatchObject({ status: 404 });
  });

  it('throws ApiClientError on 5xx', async () => {
    const { client } = makeClient([{ status: 500, body: { error: { code: 'BOOM' } } }]);
    await expect(client.createMatter({ title: 'x' })).rejects.toBeInstanceOf(ApiClientError);
  });

  it('retrieveForMatter hits the matter-scoped endpoint', async () => {
    const { client, calls } = makeClient([
      {
        status: 200,
        body: {
          matterId: 'm1',
          query: 'q',
          passages: [
            {
              sourceId: 's1',
              title: 'TBK m. 11',
              quote: 'foo',
              score: 0.9,
              ref: { source: 'mevzuat', number: '6098', kind: 'kanun' },
            },
          ],
        },
      },
    ]);
    const r = await client.retrieveForMatter('m1', { query: 'q' });
    expect(r.passages).toHaveLength(1);
    expect(calls[0].url).toBe('http://api.test:8132/v1/matters/m1/retrieve');
  });

  it('createDocument POSTs to the matter-scoped documents endpoint', async () => {
    const { client, calls } = makeClient([{ status: 201, body: { id: 'd1', matterId: 'm1' } }]);
    await client.createDocument('m1', { documentType: 'dilekce', title: 'T' });
    expect(calls[0].url).toBe('http://api.test:8132/v1/matters/m1/documents');
  });

  it('exportDocument hits the documents export endpoint', async () => {
    const { client, calls } = makeClient([
      { status: 200, body: { contentType: 'application/pdf', filename: 'dilekce.pdf', dataBase64: 'AAA=' } },
    ]);
    const r = await client.exportDocument('d1', { format: 'pdf' });
    expect(r.filename).toBe('dilekce.pdf');
    expect(calls[0].url).toBe('http://api.test:8132/v1/documents/d1/export');
  });

  it('startAgentRun / getAgentRun hit the right paths', async () => {
    const { client, calls } = makeClient([
      { status: 201, body: { id: 'r1', matterId: 'm1', workflow: 'classify', status: 'running', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z' } },
      { status: 200, body: { id: 'r1', matterId: 'm1', workflow: 'classify', status: 'completed', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z', steps: [] } },
    ]);
    const r = await client.startAgentRun('m1', { persona: 'lawyer', workflow: 'classify', input: {} });
    expect(r.id).toBe('r1');
    const r2 = await client.getAgentRun('r1');
    expect(r2.status).toBe('completed');
    expect(calls[0].url).toBe('http://api.test:8132/v1/matters/m1/agent-runs');
    expect(calls[1].url).toBe('http://api.test:8132/v1/agent-runs/r1');
  });

  it('passagesToCitations maps passages to flat refs', () => {
    const cits = passagesToCitations([
      { sourceId: 's1', title: 'TBK m. 11', quote: 'q' },
      { sourceId: 's2', locator: 'm. 12', quote: 'q' },
    ]);
    expect(cits).toEqual([
      { sourceId: 's1', locator: 'TBK m. 11', title: 'TBK m. 11' },
      { sourceId: 's2', locator: 'm. 12', title: undefined },
    ]);
  });
});
