import { describe, it, expect } from 'vitest';
import { SourceRegistry } from './registry.js';
import { FixtureAdapter } from './adapters/fixture.js';

describe('SourceRegistry', () => {
  it('registers and lists adapters', () => {
    const r = new SourceRegistry();
    const a = new FixtureAdapter({ id: 'test', displayName: 'Test' });
    r.register(a);
    expect(r.list()).toHaveLength(1);
    expect(r.get('test')?.id).toBe('test');
  });

  it('rejects duplicate ids', () => {
    const r = new SourceRegistry();
    r.register(new FixtureAdapter({ id: 'x', displayName: 'X' }));
    expect(() => r.register(new FixtureAdapter({ id: 'x', displayName: 'X2' }))).toThrow();
  });
});
