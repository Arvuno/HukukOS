import type { Readable } from 'node:stream';

export interface PutOptions {
  mimeType: string;
  /** Max bytes; abort the stream if exceeded. */
  maxBytes: number;
  metadata?: Record<string, string>;
}

export interface PutResult {
  key: string;
  size: number;
  sha256: string;
}

export interface ObjectMetadata {
  key: string;
  size: number;
  sha256: string;
  mimeType: string | null;
  lastModified: Date;
}

export interface GetResult {
  stream: Readable;
  meta: ObjectMetadata;
}

export interface DeleteOptions {
  mustExist?: boolean;
}

export interface StorageAdapter {
  put(
    bucket: string,
    key: string,
    body: Readable,
    opts: PutOptions,
  ): Promise<PutResult>;
  get(bucket: string, key: string): Promise<GetResult | null>;
  head(bucket: string, key: string): Promise<ObjectMetadata | null>;
  delete(bucket: string, key: string, opts?: DeleteOptions): Promise<void>;
}
