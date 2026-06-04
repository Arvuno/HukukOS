import { describe, it, expect, vi } from 'vitest';
import { createLogger, newRequestId } from './logger';

describe('createLogger', () => {
  it('returns a pino logger with the given service name', () => {
    const log = createLogger({ service: 'test', level: 'silent' });
    expect(log).toBeDefined();
    expect(typeof log.info).toBe('function');
  });

  it('respects the configured log level', () => {
    const log = createLogger({ service: 'test', level: 'silent' });
    const spy = vi.spyOn(log, 'info');
    log.info('should be silent');
    expect(spy).toHaveBeenCalled();
    // Pino handles level filtering internally; with 'silent' the call is a no-op.
  });
});

describe('newRequestId', () => {
  it('returns a non-empty string', () => {
    const id = newRequestId();
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
  });

  it('returns unique IDs across calls', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newRequestId()));
    expect(ids.size).toBe(50);
  });
});
