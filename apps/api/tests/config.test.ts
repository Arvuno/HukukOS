import { describe, expect, it } from 'vitest';
import { loadTestEnv } from '../src/config.js';

describe('config', () => {
  it('provides stable defaults for test boot', () => {
    const env = loadTestEnv();

    expect(env.NODE_ENV).toBe('test');
    expect(env.JWT_SECRET).toHaveLength(32);
    expect(env.REFRESH_TOKEN_SECRET).toHaveLength(32);
    expect(env.LLM_PROVIDER).toBe('stub');
  });
});
