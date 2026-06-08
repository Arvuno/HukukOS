import { describe, it, expect } from 'vitest';
import { RetrievalService } from './service.js';
import type { RetrievalResultRow } from '../types/result.js';

const row = (overrides: Partial<RetrievalResultRow>): RetrievalResultRow => ({
  ordinal: 0,
  kind: 'precedent',
  sourceId: 's',
  precedentId: 'p1',
  title: '9. HD kararı',
  matchedText: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmemesi hukuka aykırıdır.',
  headingPath: [],
  surface: [],
  relevanceScore: 0.7,
  authorityScore: 0.8,
  freshnessScore: 0.6,
  compositeScore: 0.7,
  reasoning: '',
  flags: [],
  citation: null,
  ...overrides,
});

describe('RetrievalService wrappers', () => {
  const svc = new RetrievalService({} as never);

  it('groupByChamberAndTopic filters to kind=precedent', () => {
    const out = svc.groupByChamberAndTopic([
      row({ precedentId: 'p1', chamber: '9. HD' }),
      row({ sourceId: 'leg1', kind: 'legislation' }),
    ]);
    expect(out.byChamber['9. HD']).toEqual(['p1']);
    expect(out.byChamber['leg1']).toBeUndefined();
  });

  it('compareToMatter returns one entry per precedent', () => {
    const out = svc.compareToMatter(
      [row({ precedentId: 'p1', compositeScore: 0.6 })],
      { id: 'm1', facts: ['İşçi 5 yıl çalıştı.'] },
    );
    expect(out).toHaveLength(1);
    expect(out[0]!.precedentId).toBe('p1');
  });
});
