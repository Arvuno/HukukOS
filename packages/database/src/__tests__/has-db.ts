/**
 * Resolve DATABASE_URL_TEST at file-load time.
 *
 * Vitest evaluates `describe.skipIf` at file import time, so the
 * condition must not depend on async lifecycle hooks. Database
 * integration tests are opt-in and only run when a dedicated
 * `DATABASE_URL_TEST` is present.
 */
export const TEST_DATABASE_URL: string | null =
  process.env['DATABASE_URL_TEST'] ?? null;

export const HAS_DATABASE = TEST_DATABASE_URL !== null;
