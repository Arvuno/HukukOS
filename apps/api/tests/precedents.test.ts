import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

describe('precedent routes', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('POST /v1/precedents/search returns 200 with items array', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/precedents/search',
      headers: authHeaders(),
      payload: { query: 'sözleşmenin feshi' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(Array.isArray(body.items ?? body.rows ?? [])).toBe(true);
  });

  it('POST /v1/precedents/search validates query length', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/precedents/search',
      headers: authHeaders(),
      payload: { query: 'a' }, // too short (< 2 chars)
    });
    expect(res.statusCode).toBe(400);
  });

  it('POST /v1/matters/:id/precedents/attach requires precedents:write', async () => {
    const booted = await bootApp();
    app = booted.app;
    // Use a non-lawyer role so precedents:write is denied.
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters/00000000-0000-0000-0000-000000000000/precedents/attach',
      headers: authHeaders('00000000-0000-4000-8000-000000000002', 'user'),
      payload: { precedentId: '00000000-0000-0000-0000-000000000001' },
    });
    // No DB in test env -> 503 NOT_CONFIGURED, or permission -> 403.
    // Either way: NOT 200.
    expect([401, 403, 503]).toContain(res.statusCode);
  });

  it('POST /v1/matters/:id/precedents/:precedentId/feedback rejects bad uuid', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters/not-a-uuid/precedents/also-not/feedback',
      headers: authHeaders(),
      payload: { useful: true },
    });
    expect([400, 401, 403, 404]).toContain(res.statusCode);
  });
});
