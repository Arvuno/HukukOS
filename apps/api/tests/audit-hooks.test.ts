/**
 * Audit hooks fire on successful mutations.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { bootApp, closeApp, authHeaders } from './helpers.js';
import type { FastifyInstance } from 'fastify';

const MATTER_ID = '11111111-1111-4111-8111-111111111111';

describe('audit hooks', () => {
  let app: FastifyInstance;
  let audit: ReturnType<typeof bootApp> extends Promise<infer R> ? R extends { audit: infer A } ? A : never : never;

  afterEach(async () => {
    if (app) await closeApp(app);
  });

  it('records an audit row for POST /v1/matters/:id/agent-runs', async () => {
    const booted = await bootApp();
    app = booted.app;
    audit = booted.audit;
    const res = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'lawyer', '00000000-0000-4000-8000-0000000000aa'),
      payload: { persona: 'citizen_assistant', workflow: 'intake', input: {} },
    });
    expect(res.statusCode).toBe(202);
    const entry = audit.entries.find((e) => e.action === 'agent.run.start');
    expect(entry).toBeTruthy();
    expect(entry?.actorUserId).toBe('00000000-0000-4000-8000-000000000001');
    expect(entry?.actorOrganizationId).toBe('00000000-0000-4000-8000-0000000000aa');
    expect(entry?.resourceKind).toBe('agent_run');
    expect(entry?.requestId).toBeTruthy();
  });

  it('records an audit row for POST /v1/sources/:id/sync', async () => {
    const booted = await bootApp();
    app = booted.app;
    audit = booted.audit;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/sources/fixture/sync',
      headers: authHeaders('00000000-0000-4000-8000-000000000001', 'admin'),
    });
    expect(res.statusCode).toBe(202);
    const entry = audit.entries.find((e) => e.action === 'source.sync');
    expect(entry).toBeTruthy();
  });

  it('does NOT record audit rows for failed requests', async () => {
    const booted = await bootApp();
    app = booted.app;
    audit = booted.audit;
    const res = await app.inject({
      method: 'POST',
      url: `/v1/matters/${MATTER_ID}/agent-runs`,
      headers: authHeaders(),
      payload: { persona: 'gandalf', workflow: 'intake', input: {} },
    });
    expect(res.statusCode).toBe(400);
    expect(audit.entries.find((e) => e.action === 'agent.run.start')).toBeUndefined();
  });
});
