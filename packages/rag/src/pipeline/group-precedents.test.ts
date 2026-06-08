import { describe, it, expect } from 'vitest';
import { groupPrecedents, type GroupablePrecedent } from './group-precedents';

const sample: GroupablePrecedent[] = [
  { id: 'p1', chamber: '9. Hukuk Dairesi', topic: 'Sözleşmenin feshi' },
  { id: 'p2', chamber: '9. Hukuk Dairesi', topic: 'Sözleşmenin feshi' },
  { id: 'p3', chamber: '11. Hukuk Dairesi', topic: 'Kira tespiti' },
  { id: 'p4', chamber: undefined, topic: 'Genel' },
];

describe('groupPrecedents', () => {
  it('groups by chamber, falling back to "Bilinmiyor" for missing', () => {
    const out = groupPrecedents(sample);
    expect(out.byChamber['9. Hukuk Dairesi']).toEqual(['p1', 'p2']);
    expect(out.byChamber['11. Hukuk Dairesi']).toEqual(['p3']);
    expect(out.byChamber['Bilinmiyor']).toEqual(['p4']);
  });

  it('groups by topic', () => {
    const out = groupPrecedents(sample);
    expect(out.byTopic['Sözleşmenin feshi']).toEqual(['p1', 'p2']);
    expect(out.byTopic['Kira tespiti']).toEqual(['p3']);
    expect(out.byTopic['Genel']).toEqual(['p4']);
  });

  it('returns empty records for an empty input', () => {
    const out = groupPrecedents([]);
    expect(out.byChamber).toEqual({});
    expect(out.byTopic).toEqual({});
  });

  it('is stable — preserves first-seen order within a group', () => {
    const out = groupPrecedents([
      { id: 'a', chamber: 'X', topic: 't' },
      { id: 'b', chamber: 'X', topic: 't' },
    ]);
    expect(out.byChamber['X']).toEqual(['a', 'b']);
  });
});
