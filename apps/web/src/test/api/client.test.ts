import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import { request, ApiClientError } from '@/lib/api/client';
import { HealthResponse } from '@/lib/api/schemas/common';
import { MatterList } from '@/lib/api/schemas/matter';
import { matters } from '@/lib/api/matters';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('api.request', () => {
  it('parses a successful response with the schema', async () => {
    server.use(
      http.get('*/health', () =>
        HttpResponse.json({ status: 'ok', version: '1.0.0', uptime: 100 }),
      ),
    );
    const data = await request(HealthResponse, 'GET', '/health');
    expect(data.status).toBe('ok');
  });

  it('throws ApiClientError on 4xx', async () => {
    server.use(
      http.get('*/health', () =>
        HttpResponse.json({ code: 'BAD', message: 'no' }, { status: 400 }),
      ),
    );
    await expect(request(HealthResponse, 'GET', '/health')).rejects.toBeInstanceOf(ApiClientError);
  });

  it('throws SCHEMA_MISMATCH when the body does not parse', async () => {
    server.use(
      http.get('*/v1/matters', () => HttpResponse.json([{ wrong: 'shape' }])),
    );
    try {
      await request(MatterList, 'GET', '/v1/matters');
      expect.fail('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ApiClientError);
      expect((e as ApiClientError).code).toBe('SCHEMA_MISMATCH');
    }
  });

  it('builds /v1/ prefix for resource paths', async () => {
    let requestedUrl = '';
    server.use(
      http.get('*/v1/matters', ({ request }) => {
        requestedUrl = request.url;
        return HttpResponse.json({ items: [], nextCursor: null });
      }),
    );
    await matters.list();
    expect(requestedUrl).toMatch(/\/v1\/matters$/);
  });
});
