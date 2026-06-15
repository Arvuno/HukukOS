/**
 * Audit-log middleware.
 *
 * Spec requirement: every mutation route should produce an audit log row.
 *
 * The middleware inspects the response and writes one row per
 * successful mutation (2xx) using the configured `AuditService`.
 * Failed requests are not audited at this layer — handlers may still
 * call `audit.record(...)` directly for failure events.
 *
 * Routes opt in by setting `req.routeOptions.config.audit = { action }`
 * (and optionally `resource(req) => ({ kind, id })`).
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';

export interface AuditEntry {
  actorUserId: string | null;
  actorOrganizationId: string | null;
  action: string;
  resourceKind: string | null;
  resourceId: string | null;
  details: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  requestId: string | null;
}

export interface AuditService {
  record(entry: AuditEntry): Promise<unknown>;
}

export interface AuditRouteConfig {
  /** Stable action code, e.g. "matter.create", "document.finalize". */
  action: string;
  /** Resource kind (snake_case). Defaults to the route URL. */
  resourceKind?: string;
  /** Derive the resource id from the request. */
  resourceId?: (req: FastifyRequest, payload: unknown) => string | null;
  /** Derive extra audit `details` from the request + response payload. */
  details?: (req: FastifyRequest, payload: unknown) => Record<string, unknown>;
}

declare module 'fastify' {
  interface FastifyContextConfig {
    audit?: AuditRouteConfig;
  }
}

function getRequestIp(req: FastifyRequest): string | null {
  const xf = req.headers['x-forwarded-for'];
  if (typeof xf === 'string') return xf.split(',')[0]?.trim() ?? null;
  return req.ip ?? null;
}

export function registerAudit(app: FastifyInstance, audit: AuditService): void {
  app.addHook('onResponse', async (req, reply) => {
    const cfg = req.routeOptions.config?.audit;
    if (!cfg) return;
    if (reply.statusCode < 200 || reply.statusCode >= 300) return;

    const ctx = req.requestContext;
    const payload = replyBody(reply);
    const entry: AuditEntry = {
      actorUserId: ctx?.user?.id ?? null,
      actorOrganizationId: ctx?.organizationId ?? null,
      action: cfg.action,
      resourceKind: cfg.resourceKind ?? null,
      resourceId: cfg.resourceId ? cfg.resourceId(req, payload) : null,
      details: cfg.details ? safeDetails(cfg.details(req, payload)) : {},
      ipAddress: getRequestIp(req),
      userAgent: headerString(req, 'user-agent'),
      requestId: ctx?.requestId ?? null,
    };

    try {
      await audit.record(entry);
    } catch (err) {
      req.log.error({ err, action: cfg.action }, 'audit write failed');
    }
  });
}

function safeDetails(value: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
  } catch {
    return { note: 'details-serialisation-failed' };
  }
}

function replyBody(reply: { request: { raw: { body?: unknown } } | { body?: unknown } }): unknown {
  // Fastify stores the parsed body on the request object after validation.
  const r = reply.request as unknown as { body?: unknown };
  return r.body ?? null;
}

function headerString(req: FastifyRequest, name: string): string | null {
  const v = req.headers[name];
  return typeof v === 'string' ? v : null;
}
