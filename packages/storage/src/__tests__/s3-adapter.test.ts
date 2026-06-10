import { describe, it, expect } from 'vitest';
import { Readable } from 'node:stream';
import { S3StorageAdapter } from '../s3-adapter.js';
import { NotImplementedError } from '../errors.js';
import type { StorageAdapter } from '../types.js';

describe('S3StorageAdapter (stub)', () => {
  it('is a StorageAdapter', () => {
    const a: StorageAdapter = new S3StorageAdapter({ bucket: 'x' });
    expect(a).toBeInstanceOf(S3StorageAdapter);
  });

  it('put throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(
      a.put('b', 'k', Readable.from([]), { mimeType: 'text/plain', maxBytes: 16 }),
    ).rejects.toBeInstanceOf(NotImplementedError);
  });

  it('get throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(a.get('b', 'k')).rejects.toBeInstanceOf(NotImplementedError);
  });

  it('head throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(a.head('b', 'k')).rejects.toBeInstanceOf(NotImplementedError);
  });

  it('delete throws NotImplementedError', async () => {
    const a = new S3StorageAdapter({ bucket: 'x' });
    await expect(a.delete('b', 'k')).rejects.toBeInstanceOf(NotImplementedError);
  });
});
