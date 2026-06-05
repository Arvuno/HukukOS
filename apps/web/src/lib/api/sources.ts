import { request } from './client';
import { LegalSource, LegalSourceList } from './schemas/source';

export const sources = {
  list: (signal?: AbortSignal) => request(LegalSourceList, 'GET', '/v1/sources', undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(LegalSource, 'GET', `/v1/sources/${id}`, undefined, { signal }),
};
