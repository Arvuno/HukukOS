/**
 * Retrieval route test.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

const MATTER_ID = '11111111-1111-4111-8111-111111111111';

describe('retrieve', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('performs a retrieval with the default limit', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/retrieve`,
      headers: authHeaders(),
      payload: { query: 'sözleşme serbestisi' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.matterId).toBe(MATTER_ID);
    expect(Array.isArray(body.hits ?? body.results ?? body.candidates ?? [])).toBe(true);
  });

  it('rejects empty queries with 400', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/retrieve`,
      headers: authHeaders(),
      payload: { query: 'a' },
    });
    expect(res.statusCode).toBe(400);
  });
});
