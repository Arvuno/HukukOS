import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { bootApp, closeApp, authHeaders } from './helpers.js';

interface DemoScenario {
  id: string;
  title: string;
  dslExampleFile: string;
}

const here = dirname(fileURLToPath(import.meta.url));
const examplesDir = join(here, '..', '..', '..', 'packages', 'legal-dsl', 'examples');
const scenarios = JSON.parse(
  readFileSync(join(examplesDir, 'demo-scenarios.json'), 'utf-8'),
) as DemoScenario[];

describe('demo scenarios — matter route validation', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    if (app) await closeApp(app);
  });

  for (const scenario of scenarios) {
    it(`accepts the create payload shape for ${scenario.id} before the DB guard`, async () => {
      const booted = await bootApp();
      app = booted.app;
      const structuredDslJson = JSON.parse(
        readFileSync(join(examplesDir, scenario.dslExampleFile), 'utf-8'),
      ) as Record<string, unknown>;

      const res = await app.inject({
        method: 'POST',
        url: '/v1/matters',
        headers: authHeaders(),
        payload: {
          title: scenario.title,
          jurisdiction: 'TR',
          structuredDslJson,
          dslSchemaVersion: '1.0',
        },
      });

      expect(res.statusCode).toBe(503);
      expect(res.json().error.code).toBe('DATABASE_UNAVAILABLE');
    });
  }
});
