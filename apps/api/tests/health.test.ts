import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp } from './helpers.js';
import type { FastifyInstance } from 'fastify';

describe('health', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('exposes a public /health endpoint', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('hukukos-api');
  });

  it('exposes a public /health/ready endpoint', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({ method: 'GET', url: '/health/ready' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ready');
    expect(body.checks).toMatchObject({
      api: { status: 'ok' },
      database: { status: 'skipped' },
    });
  });

  it('exposes a public /metrics endpoint in Prometheus text format', async () => {
    const booted = await bootApp();
    app = booted.app;

    await app.inject({ method: 'GET', url: '/health' });
    const res = await app.inject({ method: 'GET', url: '/metrics' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.body).toContain('http_requests_total');
    expect(res.body).toContain('http_request_duration_ms');
  });

  it('serves the OpenAPI spec at /v1/docs.json', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({ method: 'GET', url: '/v1/docs.json' });
    expect(res.statusCode).toBe(200);
    const spec = res.json();
    expect(spec.openapi).toBe('3.0.3');
    expect(spec.info.title).toBe('HukukOS API');
    expect(spec.paths['/v1/matters']).toBeTruthy();
  });

  it('serves a docs HTML page at /v1/docs', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({ method: 'GET', url: '/v1/docs' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.body).toContain('swagger-ui');
  });
});
