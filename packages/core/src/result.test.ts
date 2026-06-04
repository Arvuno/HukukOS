import { describe, it, expect } from 'vitest';
import { ok, err, isOk, isErr, map, mapErr, unwrap, unwrapOr } from './result';

describe('Result', () => {
  it('creates Ok and Err variants', () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 });
    expect(err('boom')).toEqual({ ok: false, error: 'boom' });
  });

  it('isOk / isErr narrow correctly', () => {
    const r: import('./result.js').Result<number, string> = ok(42);
    expect(isOk(r)).toBe(true);
    expect(isErr(r)).toBe(false);
  });

  it('map applies f to Ok value', () => {
    const r = map(ok(2), (n) => n * 3);
    expect(r).toEqual({ ok: true, value: 6 });
  });

  it('map passes through Err', () => {
    const r = map(err('x') as import('./result.js').Result<number, string>, (n) => n * 3);
    expect(r).toEqual({ ok: false, error: 'x' });
  });

  it('mapErr transforms Err value', () => {
    const r = mapErr(err('x') as import('./result.js').Result<number, string>, (e) => e.toUpperCase());
    expect(r).toEqual({ ok: false, error: 'X' });
  });

  it('unwrap returns value for Ok', () => {
    expect(unwrap(ok(7))).toBe(7);
  });

  it('unwrap throws for Err', () => {
    expect(() => unwrap(err('boom'))).toThrow();
  });

  it('unwrapOr returns fallback for Err', () => {
    expect(unwrapOr(err('x') as import('./result.js').Result<number, string>, 99)).toBe(99);
    expect(unwrapOr(ok(5), 99)).toBe(5);
  });
});
