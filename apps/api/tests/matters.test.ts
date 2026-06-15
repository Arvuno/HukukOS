/**
 * Matter route tests.
 *
 * The API runs in no-db mode (no DATABASE_URL → repositories short
 * circuit). The matter routes require the DB, so these tests assert
 * the 503 envelope and the auth gating. The behaviour with a real
 * database is exercised by `apps/api/tests/db.integration.test.ts`
 * which only runs when `DATABASE_URL` is set.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

describe('matters', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('returns 503 DATABASE_UNAVAILABLE when no DB is configured', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters',
      headers: authHeaders(),
      payload: { title: 'Test matter' },
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe('DATABASE_UNAVAILABLE');
  });

  it('rejects empty titles with 400', async () => {
    // Even without a DB, the body validator runs first.
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters',
      headers: authHeaders(),
      payload: { title: '' },
    });
    // 400 because zod fails first
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('requires cases:write for POST /v1/matters', async () => {
    const booted = await bootApp();
    app = booted.app;
    const user = authHeaders('00000000-0000-4000-8000-000000000001', 'user');
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters',
      headers: user,
      payload: { title: 'Test matter' },
    });
    // user role has cases:write per the rbac table, so we expect 503
    // (no DB), NOT 403.
    expect([200, 201, 503]).toContain(res.statusCode);
  });

  it('agents may not create matters (no cases:write)', async () => {
    const booted = await bootApp();
    app = booted.app;
    const user = authHeaders('00000000-0000-4000-8000-000000000001', 'agent');
    const res = await app.inject({
      method: 'POST',
      url: '/v1/matters',
      headers: user,
      payload: { title: 'Test matter' },
    });
    expect(res.statusCode).toBe(403);
  });

  it('GET /v1/matters/:id with a non-uuid id returns 400', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/matters/not-a-uuid',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});
