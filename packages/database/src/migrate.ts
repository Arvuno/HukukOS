/**
 * Programmatic migration runner.
 *
 * Reads the Drizzle migration journal from `./drizzle/meta/_journal.json`
 * and applies every pending migration to the database. Intended for
 * production deploys and for the test bootstrap.
 *
 * The migrations folder is colocated with this package so the same
 * SQL is applied in dev, CI, and prod — no separate "schema.sql".
 */

import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { Pool, type PoolClient } from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
/**
 * The compiled `dist/migrate.js` lives next to `drizzle/` after
 * `tsc`. In a dev context (running from `src/`) the path differs.
 * We resolve it relative to this file with a small fallback.
 */
function resolveDrizzleDir(): string {
  // dist layout: <pkg>/dist/migrate.js → <pkg>/drizzle
  // src layout:  <pkg>/src/migrate.ts → <pkg>/drizzle
  return resolve(__dirname, '..', 'drizzle');
}

interface JournalEntry {
  when: number;
  tag: string;
  breakpoints: boolean;
}

interface Journal {
  version: string;
  dialect: 'postgresql';
  entries: JournalEntry[];
}

/** Parse a single `.sql` file into the statements drizzle-kit emits. */
function splitStatements(sql: string): string[] {
  return sql
    .split(/--> statement-breakpoint/g)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Apply all migrations found under the package's `drizzle/` directory. */
export async function runMigrations(pool: Pool): Promise<{ applied: string[] }> {
  const drizzleDir = resolveDrizzleDir();
  const journalPath = join(drizzleDir, 'meta', '_journal.json');
  const journalRaw = await readFile(journalPath, 'utf8');
  const journal = JSON.parse(journalRaw) as Journal;

  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await ensureMigrationsTable(client);
    const seen = await readAppliedTags(client);
    for (const entry of journal.entries) {
      if (seen.has(entry.tag)) continue;
      const sqlPath = join(drizzleDir, `${entry.tag}.sql`);
      const sql = await readFile(sqlPath, 'utf8');
      const statements = splitStatements(sql);
      await client.query('BEGIN');
      try {
        for (const stmt of statements) {
          await client.query(stmt);
        }
        await client.query('INSERT INTO _drizzle_migrations (tag) VALUES ($1)', [entry.tag]);
        await client.query('COMMIT');
        applied.push(entry.tag);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    client.release();
  }
  return { applied };
}

async function ensureMigrationsTable(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS _drizzle_migrations (
      id SERIAL PRIMARY KEY,
      tag TEXT NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

async function readAppliedTags(client: PoolClient): Promise<Set<string>> {
  const r = await client.query<{ tag: string }>('SELECT tag FROM _drizzle_migrations');
  return new Set(r.rows.map((row) => row.tag));
}

/** Re-export for tests: list the migration files on disk. */
export async function listMigrationFiles(): Promise<string[]> {
  const dir = resolveDrizzleDir();
  const files = await readdir(dir);
  return files.filter((f) => f.endsWith('.sql')).sort();
}
