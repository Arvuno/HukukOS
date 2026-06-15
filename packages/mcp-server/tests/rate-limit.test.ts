import { describe, it, expect } from 'vitest';
import { SlidingWindowRateLimiter } from '../src/rate-limit.js';

describe('SlidingWindowRateLimiter', () => {
  it('allows up to the limit in a window', () => {
    const rl = new SlidingWindowRateLimiter(3, 60_000);
    const t = 1_000_000;
    expect(rl.take('a', t).ok).toBe(true);
    expect(rl.take('a', t + 1).ok).toBe(true);
    expect(rl.take('a', t + 2).ok).toBe(true);
    const r = rl.take('a', t + 3);
    expect(r.ok).toBe(false);
    expect(r.state.used).toBe(3);
  });

  it('keys are independent', () => {
    const rl = new SlidingWindowRateLimiter(1, 60_000);
    const t = 1_000_000;
    expect(rl.take('a', t).ok).toBe(true);
    expect(rl.take('b', t).ok).toBe(true);
    expect(rl.take('a', t + 1).ok).toBe(false);
    expect(rl.take('b', t + 1).ok).toBe(false);
  });

  it('window resets after windowMs', () => {
    const rl = new SlidingWindowRateLimiter(1, 100);
    const t = 1_000_000;
    expect(rl.take('a', t).ok).toBe(true);
    expect(rl.take('a', t + 50).ok).toBe(false);
    expect(rl.take('a', t + 150).ok).toBe(true);
  });

  it('peek returns current state without consuming', () => {
    const rl = new SlidingWindowRateLimiter(2, 100);
    const t = 1_000_000;
    expect(rl.peek('a', t).remaining).toBe(2);
    rl.take('a', t);
    expect(rl.peek('a', t).remaining).toBe(1);
    expect(rl.peek('a', t).remaining).toBe(1);
  });

  it('rejects invalid limits', () => {
    expect(() => new SlidingWindowRateLimiter(0, 1000)).toThrow();
  });
});
