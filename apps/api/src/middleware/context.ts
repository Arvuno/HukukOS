/**
 * Request context — the per-request object Fastify stores on `req`.
 *
 * Auth, org, and audit middleware all enrich this context. Routes read
 * `req.requestContext` rather than reaching back to request headers so
 * the wiring is explicit and easily mockable in tests.
 */
import type { Role } from '@hukukos/auth';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
}

export interface RequestContext {
  /** Stable id for the request — also written to the response header. */
  requestId: string;
  /** Resolved user, if authentication succeeded. */
  user?: AuthenticatedUser;
  /** Resolved organization (tenant) id, if the user belongs to one. */
  organizationId?: string | null;
  /** When the request started (for latency reporting). */
  startedAt: number;
}

declare module 'fastify' {
  interface FastifyRequest {
    requestContext: RequestContext;
  }
}

export function emptyRequestContext(): RequestContext {
  return { requestId: '', startedAt: 0 };
}

export const REQUEST_ID_HEADER = 'x-request-id';
export const AUTH_HEADER = 'authorization';
export const ORG_HEADER = 'x-organization-id';
export const USER_ID_HEADER = 'x-user-id';
export const USER_ROLE_HEADER = 'x-user-role';
export const USER_EMAIL_HEADER = 'x-user-email';
