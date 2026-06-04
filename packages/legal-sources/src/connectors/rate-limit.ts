/**
 * Rate limiter.
 *
 * Connectors that perform real HTTP MUST go through this gate before
 * every request. The limiter enforces three constraints simultaneously:
 *  1. `minDelayMs` between consecutive requests (politeness floor),
 *  2. `requestsPerMinute` rolling window,
 *  3. `requestsPerHour` rolling window.
 *
 * It also supports an explicit `recordBackoff()` hook so a connector that
 * sees an HTTP 429 can push back the next available slot.
 *
 * Rationale: source providers publish wildly different limits and the
 * connector author should declare the limit once (via SourceRateLimitPolicy)
 * and never have to thread it through every call site.
 */
import type { SourceRateLimitPolicy } from './types.js';

export interface Sleep {
  (ms: number): Promise<void>;
}

const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class RateLimiter {
  private lastRequestAt = 0;
  private readonly minuteWindow: number[] = [];
  private readonly hourWindow: number[] = [];
  private backoffUntil = 0;

  constructor(
    private readonly policy: SourceRateLimitPolicy,
    private readonly clock: () => number = Date.now,
    private readonly sleep: Sleep = defaultSleep,
  ) {}

  /**
   * Block until it is safe to make another request. Returns the elapsed
   * wait in milliseconds (useful for tests and logs).
   */
  async acquire(): Promise<number> {
    const start = this.clock();
    while (true) {
      const now = this.clock();
      this.prune(now);
      const waitMs = this.nextAvailableInMs(now);
      if (waitMs <= 0) {
        this.lastRequestAt = now;
        this.minuteWindow.push(now);
        this.hourWindow.push(now);
        return now - start;
      }
      await this.sleep(waitMs);
    }
  }

  /**
   * Push back the next available slot after a 429. The caller supplies
   * the retry-after value; we use it directly when policy permits.
   */
  recordBackoff(retryAfterMs: number): void {
    if (!this.policy.backoffOn429) return;
    this.backoffUntil = Math.max(this.backoffUntil, this.clock() + retryAfterMs);
  }

  private nextAvailableInMs(now: number): number {
    const sinceLast = now - this.lastRequestAt;
    let wait = Math.max(0, this.policy.minDelayMs - sinceLast);

    if (this.minuteWindow.length >= this.policy.requestsPerMinute) {
      const oldest = this.minuteWindow[0] ?? now;
      wait = Math.max(wait, oldest + 60_000 - now);
    }
    if (this.hourWindow.length >= this.policy.requestsPerHour) {
      const oldest = this.hourWindow[0] ?? now;
      wait = Math.max(wait, oldest + 3_600_000 - now);
    }
    if (this.backoffUntil > now) {
      wait = Math.max(wait, this.backoffUntil - now);
    }
    return wait;
  }

  private prune(now: number): void {
    while (this.minuteWindow.length > 0 && (this.minuteWindow[0] ?? 0) <= now - 60_000) {
      this.minuteWindow.shift();
    }
    while (this.hourWindow.length > 0 && (this.hourWindow[0] ?? 0) <= now - 3_600_000) {
      this.hourWindow.shift();
    }
  }
}
