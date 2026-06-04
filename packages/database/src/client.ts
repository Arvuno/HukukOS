import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema>;

export interface DatabaseConfig {
  url: string;
  /** Max pool size. Defaults to 10. */
  max?: number;
  /** Connection timeout in ms. Defaults to 5000. */
  connectionTimeoutMs?: number;
  /** Disable SSL. Defaults to false. */
  ssl?: boolean;
}

/**
 * Create a Drizzle database client.
 *
 * Callers are responsible for disposing the returned pool when shutting down —
 * use `closeDatabase({ pool })` to do so safely.
 */
export function createDatabase(config: DatabaseConfig): { db: Database; pool: Pool } {
  const pool = new Pool({
    connectionString: config.url,
    max: config.max ?? 10,
    connectionTimeoutMillis: config.connectionTimeoutMs ?? 5000,
    ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
  });
  const db = drizzle(pool, { schema });
  return { db, pool };
}

/** Gracefully close a database pool. Safe to call multiple times. */
export async function closeDatabase(handle: { pool: Pool }): Promise<void> {
  await handle.pool.end();
}

export { schema };
