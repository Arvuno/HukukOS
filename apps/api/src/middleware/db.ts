/**
 * Tiny guards that 503 when the API is in no-db mode. Routes that
 * require persistent storage call `requireDb(c)` at the top and the
 * 503 is mapped to the standard error envelope.
 */
import type { AppContainer } from '../container.js';
import { HukukOSError } from '@hukukos/core';
import type { Database } from '@hukukos/database';

export class DatabaseUnavailableError extends HukukOSError {
  public readonly code = 'DATABASE_UNAVAILABLE';
  constructor() {
    super('Database is not configured. Set DATABASE_URL to enable persistence.', 503);
  }
}

export function requireDb(c: AppContainer): Database {
  if (!c.db) throw new DatabaseUnavailableError();
  return c.db;
}
