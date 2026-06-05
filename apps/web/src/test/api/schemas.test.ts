import { describe, it, expect } from 'vitest';
import { Matter, MatterCreate } from '@/lib/api/schemas/matter';

describe('Matter schema', () => {
  it('accepts a valid matter', () => {
    const result = Matter.safeParse({
      id: 'm1',
      title: 'Test',
      status: 'draft',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      jurisdiction: 'TR',
      createdAt: '2026-06-05T10:00:00.000+03:00',
      updatedAt: '2026-06-05T10:00:00.000+03:00',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(true);
  });

  it('rejects an unknown status', () => {
    const result = Matter.safeParse({
      id: 'm1',
      title: 'Test',
      status: 'unknown',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      jurisdiction: 'TR',
      createdAt: '2026-06-05T10:00:00.000+03:00',
      updatedAt: '2026-06-05T10:00:00.000+03:00',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(false);
  });

  it('MatterCreate requires at least one party', () => {
    const result = MatterCreate.safeParse({
      title: 'Test',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(false);
  });
});
