/**
 * Test helpers — a single boot point that builds the app with a
 * captured (in-memory) audit service.
 */
import { buildApp, type BuildAppOptions } from '../src/app.js';
import { loadTestEnv } from '../src/config.js';
import { resetRateLimit } from '../src/middleware/rate-limit.js';
import type { FastifyInstance } from 'fastify';
import type { AuditEntry, AuditService } from '../src/middleware/audit.js';

export interface CapturedAudit extends AuditService {
  entries: AuditEntry[];
}

export function capturingAudit(): CapturedAudit {
  const entries: AuditEntry[] = [];
  return {
    entries,
    async record(entry) {
      entries.push(entry);
      return { id: `audit-${entries.length}` };
    },
  };
}

export interface BootResult {
  app: FastifyInstance;
  audit: CapturedAudit;
  env: ReturnType<typeof loadTestEnv>;
}

export async function bootApp(extra?: Partial<BuildAppOptions>): Promise<BootResult> {
  const env = loadTestEnv();
  const audit = capturingAudit();
  resetRateLimit();
  const { app } = await buildApp({ env, audit, skipSecurityPlugins: true, ...extra });
  await app.ready();
  return { app, audit, env };
}

export async function closeApp(app: FastifyInstance): Promise<void> {
  await app.close();
}

/** Placeholder-auth headers for a "lawyer" user. */
export function authHeaders(userId = '00000000-0000-4000-8000-000000000001', role = 'lawyer', orgId?: string) {
  const h: Record<string, string> = {
    authorization: 'Bearer placeholder.jwt.token',
    'x-user-id': userId,
    'x-user-role': role,
    'x-user-email': `${userId}@example.test`,
  };
  if (orgId) h['x-organization-id'] = orgId;
  return h;
}
