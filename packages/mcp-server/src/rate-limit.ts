/**
 * In-process rate limiter for the MCP server.
 *
 * A simple sliding-window counter keyed by caller. The MCP server
 * is a single process, so we don't need a distributed limiter —
 * the API has its own quota. This is purely a local safety net.
 */
export interface RateLimitState {
  /** Tokens left in the current window. */
  remaining: number;
  /** Wall-clock ms when the current window expires. */
  resetAt: number;
  /** Calls accepted in the current window. */
  used: number;
  /** Per-window limit. */
  limit: number;
}

export interface RateLimitResult {
  ok: boolean;
  state: RateLimitState;
}

export class SlidingWindowRateLimiter {
  private buckets = new Map<string, { used: number; resetAt: number }>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number = 60_000,
  ) {
    if (limit < 1) throw new Error('limit must be >= 1');
  }

  /** Inspect state for a key without consuming a token. */
  peek(key: string, now = Date.now()): RateLimitState {
    const b = this.buckets.get(key);
    if (!b || b.resetAt <= now) {
      return { remaining: this.limit, resetAt: now + this.windowMs, used: 0, limit: this.limit };
    }
    return { remaining: Math.max(0, this.limit - b.used), resetAt: b.resetAt, used: b.used, limit: this.limit };
  }

  /** Consume one token. Returns ok=false if the caller is rate-limited. */
  take(key: string, now = Date.now()): RateLimitResult {
    const b = this.buckets.get(key);
    if (!b || b.resetAt <= now) {
      this.buckets.set(key, { used: 1, resetAt: now + this.windowMs });
      return {
        ok: true,
        state: { remaining: this.limit - 1, resetAt: now + this.windowMs, used: 1, limit: this.limit },
      };
    }
    if (b.used >= this.limit) {
      return { ok: false, state: this.peek(key, now) };
    }
    b.used += 1;
    return { ok: true, state: this.peek(key, now) };
  }

  /** For tests. */
  reset(): void {
    this.buckets.clear();
  }
}
