/**
 * Middleware tests — error envelope, request-id, auth, audit.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

describe('error envelope + request-id', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('echoes x-request-id and sets one when missing', async () => {
    const booted = await bootApp();
    app = booted.app;
    const r1 = await app.inject({ method: 'GET', url: '/health' });
    expect(r1.headers['x-request-id']).toBeTruthy();

    const r2 = await app.inject({ method: 'GET', url: '/health', headers: { 'x-request-id': 'rid-abc' } });
    expect(r2.headers['x-request-id']).toBe('rid-abc');
  });

  it('rejects requests without auth on a protected route', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({ method: 'GET', url: '/v1/matters' });
    expect(res.statusCode).toBe(401);
    const body = res.json();
    expect(body.error.code).toBe('UNAUTHENTICATED');
    expect(body.error.request_id).toBeTruthy();
    expect(body.error.message).not.toContain('at ') ; // no stack trace
  });

  it('rejects bad roles', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/matters',
      headers: { ...authHeaders(), 'x-user-role': 'ceo' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 403 with PERMISSION_DENIED when the role lacks the permission', async () => {
    const booted = await bootApp();
    app = booted.app;
    const user = authHeaders('00000000-0000-4000-8000-000000000001', 'user');
    const res = await app.inject({
      method: 'GET',
      url: '/v1/audit-logs',
      headers: user,
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('PERMISSION_DENIED');
  });
});
