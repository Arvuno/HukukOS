import { describe, it, expect } from 'vitest';
import { MalwareDetectedError, HukukOSError } from './errors.js';

describe('MalwareDetectedError', () => {
  it('has 422 status and structured details', () => {
    const e = new MalwareDetectedError('invoice.pdf', 'EICAR test signature');
    expect(e).toBeInstanceOf(HukukOSError);
    expect(e.code).toBe('MALWARE_DETECTED');
    expect(e.statusCode).toBe(422);
    expect(e.details).toEqual({ filename: 'invoice.pdf', reason: 'EICAR test signature' });
  });
});
