import { describe, it, expect } from 'vitest';
import { buildService } from './helpers.js';

describe('no result', () => {
  it('returns empty rows and weak_source_support flag when no adapter produces a hit', async () => {
    const { svc } = buildService();
    const r = await svc.searchLegislation('asdfghjkl');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.rows).toEqual([]);
    expect(r.value.confidence.flags).toContain('weak_source_support');
  });
});
