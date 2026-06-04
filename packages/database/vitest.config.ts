import { defineConfig } from 'vitest/config';

/**
 * Vitest config for @hukukos/database.
 *
 * Passes through the dev DATABASE_URL by default so the integration
 * suite can find a database. Set DATABASE_URL_TEST to point at a
 * dedicated test database (recommended in CI).
 */
export default defineConfig({
  test: {
    env: {
      DATABASE_URL:
        process.env['DATABASE_URL_TEST'] ??
        process.env['DATABASE_URL'] ??
        'postgresql://hukukos:hukukos_dev_password@localhost:5441/hukukos',
    },
    testTimeout: 30_000,
    hookTimeout: 30_000,
    pool: 'forks',
    fileParallelism: false,
  },
});
