import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { setupServer } from 'msw/node';
import { handlers } from '@/mocks/handlers';
import { stopScriptedRun } from '@/mocks/state';

const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => {
  server.close();
  stopScriptedRun();
});

const BASE = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:8132';

describe('MSW handlers — /v1/* engine shape', () => {
  it('handles POST /v1/matters with the engine-shaped response', async () => {
    const r = await fetch(`${BASE}/v1/matters`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Test iş',
        jurisdiction: 'TR',
        domain: 'is-hukuku',
        workflowType: 'is-akdi-feshi',
      }),
    });
    expect(r.status).toBe(201);
    const body = await r.json();
    expect(body.structuredDslJson).toEqual({});
    expect(body.status).toBe('draft');
    expect(body.jurisdiction).toBe('TR');
    expect(body.domain).toBe('is-hukuku');
    expect(body.workflowType).toBe('is-akdi-feshi');
    expect(body.dslSchemaVersion).toBe('1.0');
    expect(typeof body.id).toBe('string');
    expect(typeof body.createdAt).toBe('string');
    expect(typeof body.updatedAt).toBe('string');
  });
});
