/**
 * Test harness for the @hukukos/database package.
 *
 * Provides a real Postgres-backed `Database` instance with a clean
 * schema (truncated before each test). When `DATABASE_URL_TEST` is
 * not set the harness yields `null` and the suites skip their
 * integration tests with a clear message — keeping the test runner
 * usable in environments without infrastructure.
 *
 * Usage:
 *
 *   const ctx = await createTestContext();
 *   if (!ctx) { test.skip(...); return; }
 *   it('does x', async () => {
 *     const result = await createLegalMatter(ctx.db, {...});
 *     expect(result.ok).toBe(true);
 *   });
 */

import { afterAll, beforeAll, beforeEach, afterEach } from 'vitest';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { createDatabase, closeDatabase, type Database } from '../client';
import { runMigrations } from '../migrate';

export interface TestContext {
  db: Database;
  pool: Pool;
  url: string;
}

/**
 * Create a test context.
 *
 * - Uses `DATABASE_URL_TEST` if set.
 * - Otherwise falls back to `DATABASE_URL` (the dev database).
 * - Applies migrations once on the first call.
 */
let migrationsApplied = false;
let sharedPool: Pool | null = null;
let sharedDb: Database | null = null;
let sharedUrl: string | null = null;

export function getTestContext(): TestContext {
  if (!sharedDb || !sharedPool || !sharedUrl) {
    throw new Error('getTestContext called before setupTestContext');
  }
  return { db: sharedDb, pool: sharedPool, url: sharedUrl };
}

/**
 * Initialise the shared test context. Safe to call multiple times.
 * Returns null if no DATABASE_URL is set; tests should skip in that case.
 */
export async function setupTestContext(): Promise<TestContext | null> {
  const url = process.env['DATABASE_URL_TEST'] ?? process.env['DATABASE_URL'];
  if (!url) return null;
  if (sharedDb && sharedPool && sharedUrl === url) {
    return { db: sharedDb, pool: sharedPool, url: sharedUrl };
  }
  if (sharedPool) {
    await closeDatabase({ pool: sharedPool });
  }
  const pool = new Pool({ connectionString: url, max: 4 });
  const { db } = createDatabase({ url, max: 4 });
  sharedPool = pool;
  sharedDb = db;
  sharedUrl = url;
  if (!migrationsApplied) {
    await runMigrations(pool);
    migrationsApplied = true;
  }
  return { db, pool, url };
}

/** Truncate every public table. */
export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(
    sql`TRUNCATE TABLE
        audit_logs, agent_steps, agent_runs, retrieval_results, retrieval_runs,
        document_versions, generated_documents,
        legal_evidence, legal_facts, legal_matter_events, legal_matters,
        legal_source_chunks, legal_source_documents, legal_sources, legal_precedents,
        organization_members, organizations,
        mcp_tokens, refresh_tokens, provider_credentials, users
        RESTART IDENTITY CASCADE`,
  );
}

/** Close the shared test context. Call in `afterAll`. */
export async function teardownTestContext(): Promise<void> {
  if (sharedPool) {
    await closeDatabase({ pool: sharedPool });
    sharedPool = null;
    sharedDb = null;
    sharedUrl = null;
    migrationsApplied = false;
  }
}

/**
 * Register vitest lifecycle hooks that wire the harness into the
 * current suite. Use at the top of every test file:
 *
 *   registerTestHooks();
 */
export function registerTestHooks(): void {
  beforeAll(async () => {
    const ctx = await setupTestContext();
    if (!ctx) {
      throw new Error(
        'DATABASE_URL_TEST or DATABASE_URL must be set to run integration tests',
      );
    }
  });
  beforeEach(async () => {
    if (!sharedDb) return;
    await resetDatabase(sharedDb);
  });
  afterAll(async () => {
    // Intentionally NOT closing the shared context — the pool is
    // reused across suites. teardownTestContext() is called from a
    // global `afterAll` if needed.
  });
  afterEach(async () => {
    // No-op for now; per-test cleanup happens in beforeEach.
  });
}

/** Insert a fixture user, returning the id. */
export async function insertUser(
  db: Database,
  overrides: { email?: string; fullName?: string; role?: 'user' | 'lawyer' | 'admin' } = {},
): Promise<string> {
  const { users } = await import('../schema');
  const [row] = await db
    .insert(users)
    .values({
      email: overrides.email ?? `user-${Math.random().toString(36).slice(2)}@test.local`,
      passwordHash: 'placeholder',
      fullName: overrides.fullName ?? 'Test User',
      role: overrides.role ?? 'lawyer',
    })
    .returning({ id: users.id });
  if (!row) throw new Error('failed to insert user');
  return row.id;
}

/** Insert a fixture organization, returning the id. */
export async function insertOrganization(
  db: Database,
  overrides: { slug?: string; name?: string } = {},
): Promise<string> {
  const { organizations } = await import('../schema');
  const [row] = await db
    .insert(organizations)
    .values({
      slug: overrides.slug ?? `org-${Math.random().toString(36).slice(2)}`,
      name: overrides.name ?? 'Test Org',
    })
    .returning({ id: organizations.id });
  if (!row) throw new Error('failed to insert organization');
  return row.id;
}

/** Insert a fixture legal matter, returning the id. */
export async function insertLegalMatter(
  db: Database,
  createdBy: string,
  overrides: { title?: string; organizationId?: string } = {},
): Promise<string> {
  const { legalMatters } = await import('../schema');
  const [row] = await db
    .insert(legalMatters)
    .values({
      title: overrides.title ?? `Matter ${Math.random().toString(36).slice(2)}`,
      createdBy,
      organizationId: overrides.organizationId ?? null,
      structuredDslJson: { id: 'mtr_test', schemaVersion: '1.0' },
    })
    .returning({ id: legalMatters.id });
  if (!row) throw new Error('failed to insert legal matter');
  return row.id;
}
