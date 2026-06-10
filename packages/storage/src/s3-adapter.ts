import { StorageError } from './errors.js';
export class S3StorageAdapter { async put() { throw new StorageError('S3StorageAdapter is a stub. Wire @aws-sdk/client-s3 in a follow-up PR.'); } }
