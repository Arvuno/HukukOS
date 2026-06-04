/**
 * Clock — small injection seam for time-dependent code.
 *
 * Production wires a real `Clock` that delegates to `new Date()`.
 * Tests inject a fixed clock so the audit timestamps are deterministic.
 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};
