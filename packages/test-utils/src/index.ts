/**
 * Shared test utilities for HukukOS.
 *
 * Keep this surface small and orthogonal. Tests should not depend on
 * infrastructure (no DB, no network). If you need to mock an external
 * system, define a small adapter in the package and stub it here.
 */

import { vi, type Mock } from 'vitest';

/** A controlled clock for time-dependent tests. */
export interface FakeClock {
  now: () => number;
  advance: (ms: number) => void;
  set: (ms: number) => void;
}

export function fakeClock(start = 0): FakeClock {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
    set: (ms) => {
      current = ms;
    },
  };
}

/** Build a typed vitest mock for a given interface shape. */
export function mockFn<T extends (...args: never[]) => unknown>(): Mock<T> {
  return vi.fn() as unknown as Mock<T>;
}

/** Snapshot a value as JSON, ignoring non-deterministic keys. */
export function stableJson(value: unknown, drop: string[] = []): string {
  const omit = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(omit);
    if (input && typeof input === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
        if (drop.includes(k)) continue;
        out[k] = omit(v);
      }
      return out;
    }
    return input;
  };
  return JSON.stringify(omit(value), null, 2);
}
