import { HukukOSError } from '@hukukos/core';

export class StorageError extends HukukOSError {
  public override readonly code: string = 'STORAGE_ERROR';
  constructor(message: string, statusCode = 500, details?: Record<string, unknown>) {
    super(message, statusCode, details);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class StorageNotFoundError extends StorageError {
  public override readonly code: string = 'STORAGE_NOT_FOUND';
  constructor(key: string) {
    super(`Object not found: ${key}`, 404, { key });
  }
}

export class SizeLimitError extends StorageError {
  public override readonly code: string = 'STORAGE_SIZE_LIMIT';
  public override readonly details: { limit: number; actual: number };
  constructor(limit: number, actual: number) {
    super(`File exceeds size limit (${actual} > ${limit} bytes)`, 413, { limit, actual });
    this.details = { limit, actual };
  }
}

export class InvalidKeyError extends StorageError {
  public override readonly code: string = 'STORAGE_INVALID_KEY';
  constructor(reason: string) {
    super(`Invalid storage key: ${reason}`, 400, { reason });
  }
}

export class NotImplementedError extends StorageError {
  public override readonly code: string = 'STORAGE_NOT_IMPLEMENTED';
  constructor(message: string) {
    super(message, 501);
  }
}
