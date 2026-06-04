import { describe, it, expect } from 'vitest';
import { TERM_MAP, expandTerm } from './term-map.js';

describe('TERM_MAP', () => {
  it('expands KVKK to its law name and number', () => {
    const e = expandTerm('KVKK');
    expect(e.some((s) => s.includes('6698'))).toBe(true);
    expect(e.some((s) => s.includes('Kişisel Verilerin Korunması'))).toBe(true);
  });

  it('expands IYS to its full name', () => {
    const e = expandTerm('IYS');
    expect(e.some((s) => s.includes('İleti Yönetim Sistemi'))).toBe(true);
  });

  it('expands TBK and BTK', () => {
    expect(expandTerm('TBK').some((s) => s.includes('6098'))).toBe(true);
    expect(expandTerm('BTK').some((s) => s.includes('Bilgi Teknolojileri'))).toBe(true);
  });

  it('returns the input unchanged when the term is not in the map', () => {
    expect(expandTerm('xyz_unknown_term')).toEqual(['xyz_unknown_term']);
  });

  it('is case-insensitive on lookup but preserves the original casing in the result', () => {
    expect(expandTerm('kvkk')).toContain('kvkk');
    expect(expandTerm('kvkk').length).toBeGreaterThan(1);
  });

  it('keeps the original abbreviation as the first expansion term', () => {
    const e = expandTerm('IYS');
    expect(e[0]).toBe('IYS');
  });

  it('exports a non-empty map', () => {
    expect(Object.keys(TERM_MAP).length).toBeGreaterThan(10);
  });
});
