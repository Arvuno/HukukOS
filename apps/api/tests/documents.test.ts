/**
 * Document route tests (no-db mode).
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

const MATTER_ID = '11111111-1111-4111-8111-111111111111';

describe('documents', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('returns 503 for POST without a DB', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/documents`,
      headers: authHeaders(),
      payload: { documentType: 'petition', title: 'Dilekçe' },
    });
    expect(res.statusCode).toBe(503);
  });

  it('returns 503 for GET /v1/documents/:id without a DB', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/documents/00000000-0000-4000-8000-000000000099',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(503);
  });

  it('rejects a non-uuid path param with 400', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/documents/not-a-uuid',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(400);
  });

  // The new /v1/documents/:id/versions (POST/GET) and /v1/documents/:id/export
  // routes are wired through the same requireDb(c) guard as the rest of the
  // document surface. In no-db mode they return the structured 503 envelope
  // (not 404 or 500). This test also exercises the body-validation paths
  // (non-uuid id and invalid `format`) to lock the request schemas.
  it('appends a new version and lists versions (routes wired; no-db returns 503)', async () => {
    const booted = await bootApp();
    app = booted.app;
    const DOC = '00000000-0000-4000-8000-000000000099';
    // POST /v1/documents/:id/versions
    const append = await app.inject({
      method: 'POST',
      url: `/v1/documents/${DOC}/versions`,
      headers: authHeaders(),
      payload: { bodyJson: { foo: 'bar' }, plainText: 'hello' },
    });
    expect(append.statusCode).toBe(503);
    // GET /v1/documents/:id/versions
    const list = await app.inject({
      method: 'GET',
      url: `/v1/documents/${DOC}/versions`,
      headers: authHeaders(),
    });
    expect(list.statusCode).toBe(503);
    // POST /v1/documents/:id/export
    const exp = await app.inject({
      method: 'POST',
      url: `/v1/documents/${DOC}/export`,
      headers: authHeaders(),
      payload: { format: 'docx' },
    });
    expect(exp.statusCode).toBe(503);
    // Body validation: non-uuid path param.
    const badPath = await app.inject({
      method: 'POST',
      url: '/v1/documents/not-a-uuid/versions',
      headers: authHeaders(),
      payload: { bodyJson: {} },
    });
    expect(badPath.statusCode).toBe(400);
    // Body validation: invalid `format`.
    const badFormat = await app.inject({
      method: 'POST',
      url: `/v1/documents/${DOC}/export`,
      headers: authHeaders(),
      payload: { format: 'xlsx' },
    });
    expect(badFormat.statusCode).toBe(400);
  });
});
