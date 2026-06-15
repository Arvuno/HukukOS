/**
 * Source route tests — list + sync in no-db mode, create in DB mode.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

describe('sources', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('lists in-memory sources and an empty DB list', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/sources',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(Array.isArray(body.inMemory)).toBe(true);
    expect(body.inMemory.length).toBeGreaterThan(0);
    expect(Array.isArray(body.db)).toBe(true);
  });

  it('returns 503 for POST /v1/sources without a DB', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/sources',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'admin'),
      payload: { code: 'mevzuat', name: 'Mevzuat', sourceType: 'mevzuat' },
    });
    expect(res.statusCode).toBe(503);
  });

  it('queues a sync for a known in-memory source', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/sources/fixture/sync',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'admin'),
    });
    expect(res.statusCode).toBe(202);
    expect(res.json().status).toBe('queued');
  });

  it('rejects agents from creating sources (no sources:write)', async () => {
    const booted = await bootApp();
    app = booted.app;
    const user = authHeaders('00000000-0000-4000-8000-000000000001', 'agent');
    const res = await app.inject({
      method: 'POST',
      url: '/v1/sources',
      headers: user,
      payload: { code: 'x', name: 'x', sourceType: 'mevzuat' },
    });
    expect(res.statusCode).toBe(403);
  });
});
