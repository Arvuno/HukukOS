import { describe, it, expect } from 'vitest';
import { assertSafeKey } from '../path-safety.js';
import { InvalidKeyError } from '../errors.js';

describe('assertSafeKey', () => {
  it('accepts a normal fan-out key', () => {
    expect(() => assertSafeKey('matter/m-123/evidence/ev-456/invoice.pdf')).not.toThrow();
  });

  it('rejects empty key', () => {
    expect(() => assertSafeKey('')).toThrow(InvalidKeyError);
  });

  it('rejects keys longer than 1024', () => {
    expect(() => assertSafeKey('a'.repeat(1025))).toThrow(InvalidKeyError);
  });

  it('rejects keys starting with /', () => {
    expect(() => assertSafeKey('/etc/passwd')).toThrow(InvalidKeyError);
  });

  it('rejects keys with .. segment', () => {
    expect(() => assertSafeKey('a/../b')).toThrow(InvalidKeyError);
  });

  it('rejects keys with shell metacharacters', () => {
    expect(() => assertSafeKey('foo$bar')).toThrow(InvalidKeyError);
    expect(() => assertSafeKey('foo bar')).toThrow(InvalidKeyError);
    expect(() => assertSafeKey('foo\nbar')).toThrow(InvalidKeyError);
  });

  it.each([
    'matter/m_1/ev-1/file.png',
    'with.dots/and-dashes/under_scores/file_01.pdf',
    'CAPS-and-mixed.Case',
  ])('accepts well-formed key %s', (k) => {
    expect(() => assertSafeKey(k)).not.toThrow();
  });
});
