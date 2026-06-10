import type { Readable } from 'node:stream';
import { NotImplementedError } from './errors.js';
import type { DeleteOptions, GetResult, ObjectMetadata, PutOptions, PutResult, StorageAdapter } from './types.js';

export interface S3StorageConfig {
  bucket: string;
  /** Optional region / endpoint placeholders for the follow-up PR. */
  region?: string;
  endpoint?: string;
}

/**
 * Stub. Wire `@aws-sdk/client-s3` + `@aws-sdk/lib-storage` in a follow-up PR.
 * The shape mirrors `LocalDiskStorageAdapter` so the swap is a container-only
 * change.
 */
export class S3StorageAdapter implements StorageAdapter {
  constructor(public readonly config: S3StorageConfig) {}

  private nyi(method: string): never {
    throw new NotImplementedError(
      `S3StorageAdapter.${method} is not implemented. Wire @aws-sdk/client-s3 in a follow-up.`,
    );
  }

  async put(_bucket: string, _key: string, _body: Readable, _opts: PutOptions): Promise<PutResult> {
    this.nyi('put');
  }

  async get(_bucket: string, _key: string): Promise<GetResult | null> {
    this.nyi('get');
  }

  async head(_bucket: string, _key: string): Promise<ObjectMetadata | null> {
    this.nyi('head');
  }

  async delete(_bucket: string, _key: string, _opts?: DeleteOptions): Promise<void> {
    this.nyi('delete');
  }
}
