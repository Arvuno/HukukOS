/**
 * Resolve DATABASE_URL at file-load time.
 *
 * Vitest evaluates `describe.skipIf` at file import time, so the
 * condition must not depend on async lifecycle hooks. The vitest
 * config (vitest.config.ts) populates the env, so by the time
 * test files load, `process.env.DATABASE_URL` is set.
 */
export const TEST_DATABASE_URL: string | null =
  process.env['DATABASE_URL_TEST'] ?? process.env['DATABASE_URL'] ?? null;

export const HAS_DATABASE = TEST_DATABASE_URL !== null;
