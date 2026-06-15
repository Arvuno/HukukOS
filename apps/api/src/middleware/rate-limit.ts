/**
 * Rate-limit middleware (placeholder).
 *
 * Real implementation will use Redis + a token-bucket algorithm
 * (`@fastify/rate-limit` with a Redis store). The placeholder is an
 * in-process bucket keyed by `(route, principal)` so tests can drive
 * the limits deterministically.
 *
 * The default budget is generous so unit tests do not flake; tighten
 * it via `RateLimitConfig.budgetPerMinute` in production.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';

export interface RateLimitConfig {
  budgetPerMinute: number;
  /** When true, counts anonymous callers by IP. */
  includeAnonymous: boolean;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function keyFor(req: FastifyRequest): string {
  const user = req.requestContext?.user;
  if (user) return `u:${user.id}`;
  return `ip:${req.ip ?? 'unknown'}`;
}

function take(key: string, budget: number): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const windowMs = 60_000;
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  return { allowed: b.count <= budget, remaining: Math.max(0, budget - b.count), resetAt: b.resetAt };
}

/** Test helper: clear all rate-limit state. */
export function resetRateLimit(): void {
  buckets.clear();
}

export function registerRateLimit(app: FastifyInstance, cfg: RateLimitConfig): void {
  app.addHook('onRequest', async (req, reply) => {
    if (req.routeOptions.config?.public) return;
    if (!cfg.includeAnonymous && !req.requestContext?.user) return;
    const k = keyFor(req);
    const r = take(k, cfg.budgetPerMinute);
    reply.header('x-ratelimit-limit', String(cfg.budgetPerMinute));
    reply.header('x-ratelimit-remaining', String(r.remaining));
    reply.header('x-ratelimit-reset', String(Math.ceil(r.resetAt / 1000)));
    if (!r.allowed) {
      const err = new Error('Rate limit exceeded') as Error & { code?: string; statusCode?: number };
      err.code = 'RATE_LIMITED';
      err.statusCode = 429;
      throw err;
    }
  });
}
