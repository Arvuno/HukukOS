import { describe, it, expect } from 'vitest';
import { fakeClock, stableJson } from './index';

describe('fakeClock', () => {
  it('starts at the given value', () => {
    const c = fakeClock(100);
    expect(c.now()).toBe(100);
  });

  it('advances and sets', () => {
    const c = fakeClock(0);
    c.advance(50);
    expect(c.now()).toBe(50);
    c.set(200);
    expect(c.now()).toBe(200);
  });
});

describe('stableJson', () => {
  it('drops specified keys', () => {
    const v = { id: 1, createdAt: '2025-01-01', name: 'a' };
    expect(stableJson(v, ['createdAt'])).toContain('"name": "a"');
    expect(stableJson(v, ['createdAt'])).not.toContain('createdAt');
  });

  it('handles nested objects', () => {
    const v = { a: { b: 1, t: 0 }, c: [{ t: 1, d: 2 }] };
    const out = stableJson(v, ['t']);
    expect(out).not.toContain('"t"');
  });
});
