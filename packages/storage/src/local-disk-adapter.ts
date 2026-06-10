import { createWriteStream, createReadStream } from 'node:fs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform, type Readable } from 'node:stream';
import { createHash } from 'node:crypto';
import { assertSafeKey } from './path-safety.js';
import { StorageNotFoundError, SizeLimitError } from './errors.js';
import type {
  DeleteOptions,
  GetResult,
  ObjectMetadata,
  PutOptions,
  PutResult,
  StorageAdapter,
} from './types.js';

export interface LocalDiskStorageConfig {
  root: string;
  bucket: string;
}

interface ObjectSidecar {
  mimeType: string;
  sha256: string;
  size: number;
  uploadedAt: string;
}

function sidecarPath(root: string, bucket: string, key: string): string {
  return join(root, bucket, key + '.meta.json');
}

function objectPath(root: string, bucket: string, key: string): string {
  return join(root, bucket, key);
}
// objectPath is retained for spec parity with the plan, even though
// resolve() in objectAbsPath is the active path-joining implementation.
void objectPath;

async function readSidecar(p: string): Promise<ObjectSidecar | null> {
  try {
    const raw = await readFile(p, 'utf8');
    return JSON.parse(raw) as ObjectSidecar;
  } catch {
    return null;
  }
}

class CountingHashStream extends Transform {
  public size = 0;
  private readonly hash = createHash('sha256');
  private readonly maxBytes: number;
  constructor(maxBytes: number) {
    super();
    this.maxBytes = maxBytes;
  }
  override _transform(chunk: Buffer, _enc: BufferEncoding, cb: (err?: Error | null, data?: Buffer) => void): void {
    this.size += chunk.length;
    if (this.size > this.maxBytes) {
      cb(new SizeLimitError(this.maxBytes, this.size));
      return;
    }
    this.hash.update(chunk);
    cb(null, chunk);
  }
  digest(): string {
    return this.hash.digest('hex');
  }
}

export class LocalDiskStorageAdapter implements StorageAdapter {
  constructor(private readonly cfg: LocalDiskStorageConfig) {}

  private objectAbsPath(bucket: string, key: string): string {
    assertSafeKey(bucket);
    assertSafeKey(key);
    return resolve(this.cfg.root, bucket, key);
  }

  async put(
    bucket: string,
    key: string,
    body: Readable,
    opts: PutOptions,
  ): Promise<PutResult> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    await mkdir(dirname(abs), { recursive: true });
    const counter = new CountingHashStream(opts.maxBytes);
    const ws = createWriteStream(abs, { mode: 0o600 });
    try {
      await pipeline(body, counter, ws);
    } catch (err) {
      await rm(abs, { force: true });
      throw err;
    }
    const sha256 = counter.digest();
    const sidecar: ObjectSidecar = {
      mimeType: opts.mimeType,
      sha256,
      size: counter.size,
      uploadedAt: new Date().toISOString(),
    };
    await writeFile(sidecarPath(this.cfg.root, bucket, key), JSON.stringify(sidecar), { encoding: 'utf8', mode: 0o600 });
    return { key, size: counter.size, sha256 };
  }

  async get(bucket: string, key: string): Promise<GetResult | null> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    const side = await readSidecar(sidecarPath(this.cfg.root, bucket, key));
    if (!side) return null;
    try {
      const s = await stat(abs);
      if (s.size !== side.size) return null;
    } catch {
      return null;
    }
    const stream = createReadStream(abs);
    const meta: ObjectMetadata = {
      key,
      size: side.size,
      sha256: side.sha256,
      mimeType: side.mimeType,
      lastModified: new Date(side.uploadedAt),
    };
    return { stream, meta };
  }

  async head(bucket: string, key: string): Promise<ObjectMetadata | null> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    const side = await readSidecar(sidecarPath(this.cfg.root, bucket, key));
    if (!side) return null;
    try {
      const s = await stat(abs);
      if (s.size !== side.size) return null;
    } catch {
      return null;
    }
    return {
      key,
      size: side.size,
      sha256: side.sha256,
      mimeType: side.mimeType,
      lastModified: new Date(side.uploadedAt),
    };
  }

  async delete(bucket: string, key: string, opts: DeleteOptions = {}): Promise<void> {
    assertSafeKey(bucket);
    assertSafeKey(key);
    const abs = this.objectAbsPath(bucket, key);
    const side = sidecarPath(this.cfg.root, bucket, key);
    const exists = await Promise.all([
      stat(abs).then(() => true, () => false),
      stat(side).then(() => true, () => false),
    ]);
    if (!exists[0] && !exists[1]) {
      if (opts.mustExist) {
        throw new StorageNotFoundError(key);
      }
      return;
    }
    await rm(abs, { force: true });
    await rm(side, { force: true });
  }
}
