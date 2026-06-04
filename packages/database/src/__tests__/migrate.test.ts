/**
 * Tests — programmatic migration runner.
 *
 * Verifies that the migrations are applied idempotently and that
 * `listMigrationFiles` returns the expected set of files.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'drizzle-orm';
import { Pool } from 'pg';
import { runMigrations, listMigrationFiles } from '../migrate';
import { setupTestContext, getTestContext, teardownTestContext } from './harness';
import { HAS_DATABASE } from './has-db';

let pool: Pool | null = null;

beforeAll(async () => {
  const ctx = await setupTestContext();
  if (ctx) pool = ctx.pool;
});
afterAll(async () => {
  await teardownTestContext();
  pool = null;
});

describe.skipIf(!HAS_DATABASE)('migrations', () => {
  it('lists at least one migration file on disk', async () => {
    const files = await listMigrationFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(f.endsWith('.sql')).toBe(true);
    }
  });

  it('runMigrations is idempotent (second call applies zero)', async () => {
    if (!pool) return;
    const first = await runMigrations(pool);
    const second = await runMigrations(pool);
    expect(second.applied.length).toBe(0);
    expect(first.applied.length).toBeGreaterThanOrEqual(0);
  });

  it('every public table is reachable', async () => {
    const { db } = getTestContext();
    const tables = await db.execute<{ table_name: string }>(
      sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`,
    );
    const names = tables.rows.map((r) => r.table_name);
    for (const expected of [
      'users',
      'organizations',
      'organization_members',
      'legal_matters',
      'legal_matter_events',
      'legal_facts',
      'legal_evidence',
      'generated_documents',
      'document_versions',
      'legal_sources',
      'legal_source_documents',
      'legal_source_chunks',
      'legal_precedents',
      'retrieval_runs',
      'retrieval_results',
      'agent_runs',
      'agent_steps',
      'mcp_tokens',
      'audit_logs',
      'provider_credentials',
      'refresh_tokens',
    ]) {
      expect(names).toContain(expected);
    }
  });
});
