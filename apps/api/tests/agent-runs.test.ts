/**
 * Agent-run route tests — these run in-memory; no DB needed.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

const MATTER_ID = '11111111-1111-4111-8111-111111111111';

describe('agent-runs', () => {
  let app: FastifyInstance;
  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('starts a run and returns 202 with a public run shape', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders(),
      payload: {
        persona: 'citizen_assistant',
        workflow: 'intake',
        input: { story: 'Borcum var' },
      },
    });
    expect(res.statusCode).toBe(202);
    const body = res.json();
    expect(body.id).toBeTruthy();
    expect(body.matterId).toBe(MATTER_ID);
    expect(body.persona).toBe('citizen_assistant');
    expect(body.workflow).toBe('intake');
    expect(['pending', 'running', 'succeeded', 'failed', 'awaiting_user', 'awaiting_lawyer', 'cancelled']).toContain(
      body.status,
    );
  });

  it('lists agent runs for a matter', async () => {
    const booted = await bootApp();
    app = booted.app;
    await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders(),
      payload: { persona: 'citizen_assistant', workflow: 'intake', input: {} },
    });
    const res = await app.inject({
      method: 'GET',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(Array.isArray(body.items)).toBe(true);
    expect(body.items.length).toBe(1);
  });

  it('returns 404 for an unknown run id', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'GET',
      url: '/v1/agent-runs/does-not-exist',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('streams events as Server-Sent Events', async () => {
    const booted = await bootApp();
    app = booted.app;
    const start = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders(),
      payload: { persona: 'citizen_assistant', workflow: 'intake', input: {} },
    });
    const { id } = start.json();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/agent-runs/${id}/events`,
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    expect(res.body).toContain('event: run:status');
    expect(res.body).toContain('event: run:finished');
  });

  it('rejects unknown personas with a 400', async () => {
    const booted = await bootApp();
    app = booted.app;
    const res = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders(),
      payload: { persona: 'gandalf', workflow: 'intake', input: {} },
    });
    expect(res.statusCode).toBe(400);
  });

  it('POST /v1/agent-runs/:id/restart-from-step starts a new run with same workflow and persona', async () => {
    const booted = await bootApp();
    app = booted.app;
    // 1. Start a baseline run.
    const start = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders(),
      payload: {
        persona: 'citizen_assistant',
        workflow: 'intake',
        input: { story: 'Borcum var' },
      },
    });
    expect(start.statusCode).toBe(202);
    const prev = start.json();
    // 2. Restart from a known step (intake workflow's first step id).
    const res = await app.inject({
      method: 'POST',
      url: `/v1/agent-runs/${prev.id}/restart-from-step`,
      headers: authHeaders(),
      payload: { stepId: 'extract' },
    });
    expect(res.statusCode).toBe(202);
    const next = res.json();
    // 3. New run id; same matter / persona / workflow.
    expect(next.id).toBeTruthy();
    expect(next.id).not.toEqual(prev.id);
    expect(next.matterId).toBe(MATTER_ID);
    expect(next.persona).toBe(prev.persona);
    expect(next.workflow).toBe(prev.workflow);
    expect(['pending', 'running', 'succeeded', 'failed', 'awaiting_user', 'awaiting_lawyer', 'cancelled']).toContain(
      next.status,
    );
  });
});
