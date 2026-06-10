export type PutOptions = never;
export interface StorageAdapter { put(): Promise<unknown>; }
