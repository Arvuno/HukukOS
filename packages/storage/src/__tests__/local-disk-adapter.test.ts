import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { LocalDiskStorageAdapter } from '../local-disk-adapter.js';
import { SizeLimitError, StorageNotFoundError } from '../errors.js';

let root: string;
let adapter: LocalDiskStorageAdapter;
const bucket = 'hukukos-evidence-test';

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'hukukos-storage-'));
  adapter = new LocalDiskStorageAdapter({ root, bucket });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function streamOf(buf: Buffer): Readable {
  return Readable.from([buf]);
}

describe('LocalDiskStorageAdapter', () => {
  it('round-trips bytes and computes SHA-256', async () => {
    const buf = Buffer.from('hello hukukos');
    const expected = createHash('sha256').update(buf).digest('hex');
    const r = await adapter.put(bucket, 'matter/m1/ev-1/invoice.pdf', streamOf(buf), {
      mimeType: 'application/pdf',
      maxBytes: 1024,
    });
    expect(r.size).toBe(buf.length);
    expect(r.sha256).toBe(expected);

    const g = await adapter.get(bucket, 'matter/m1/ev-1/invoice.pdf');
    expect(g).not.toBeNull();
    const got = await readFile(join(root, bucket, 'matter/m1/ev-1/invoice.pdf'));
    expect(got).toEqual(buf);
    expect(g!.meta.sha256).toBe(expected);
    expect(g!.meta.mimeType).toBe('application/pdf');
    expect(g!.meta.size).toBe(buf.length);
  });

  it('returns null from get/head when key is missing', async () => {
    expect(await adapter.get(bucket, 'missing')).toBeNull();
    expect(await adapter.head(bucket, 'missing')).toBeNull();
  });

  it('rejects uploads exceeding maxBytes', async () => {
    const big = Buffer.alloc(2048, 0x61);
    await expect(
      adapter.put(bucket, 'matter/m1/ev-1/big.bin', streamOf(big), {
        mimeType: 'application/octet-stream',
        maxBytes: 1024,
      }),
    ).rejects.toBeInstanceOf(SizeLimitError);
  });

  it('delete removes the file and sidecar', async () => {
    const buf = Buffer.from('x');
    await adapter.put(bucket, 'matter/m1/ev-1/x.txt', streamOf(buf), {
      mimeType: 'text/plain',
      maxBytes: 16,
    });
    await adapter.delete(bucket, 'matter/m1/ev-1/x.txt');
    expect(await adapter.head(bucket, 'matter/m1/ev-1/x.txt')).toBeNull();
  });

  it('delete with mustExist throws when missing', async () => {
    await expect(
      adapter.delete(bucket, 'never-existed.bin', { mustExist: true }),
    ).rejects.toBeInstanceOf(StorageNotFoundError);
  });

  it('writes the object under {root}/{bucket}/{key}', async () => {
    const buf = Buffer.from('y');
    const r = await adapter.put(bucket, 'a/b/c.txt', streamOf(buf), {
      mimeType: 'text/plain',
      maxBytes: 16,
    });
    const onDisk = join(root, bucket, 'a', 'b', 'c.txt');
    const s = await stat(onDisk);
    expect(s.size).toBe(1);
    expect(r.key).toBe('a/b/c.txt');
  });
});
