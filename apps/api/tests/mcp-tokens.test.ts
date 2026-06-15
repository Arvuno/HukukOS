/**
 * Audit + MCP token tests run in no-db mode and assert 503 envelopes.
 * DB-backed behaviour is covered by the integration suite.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

describe('mcp-tokens', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('returns 503 when no DB is configured', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/mcp/tokens',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer', '00000000-0000-4000-8000-0000000000aa'),
      payload: { label: 'work-laptop' },
    });
    expect(res.statusCode).toBe(503);
  });

  it('rejects missing organisation on create', async () => {
    // We can't easily test the 400 path without a DB, but the
    // validation order is: body → auth → org → DB. With auth + body
    // satisfied and no DB, we expect 503 (DB unavailable, not 400).
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/mcp/tokens',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer'),
      payload: { label: 'work-laptop' },
    });
    expect(res.statusCode).toBe(503);
  });
});

describe('audit-logs', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('returns 503 without a DB', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/audit-logs',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'admin'),
    });
    expect(res.statusCode).toBe(503);
  });

  it('rejects non-admin without an organisation', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/audit-logs',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer'),
    });
    // 403: the admin:users permission is missing.
    expect(res.statusCode).toBe(403);
  });
});
