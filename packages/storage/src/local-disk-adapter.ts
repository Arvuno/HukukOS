import type { StorageAdapter } from './types.js';
export class LocalDiskStorageAdapter implements Pick<StorageAdapter, 'put'> { async put() { throw new Error('not implemented'); } }
