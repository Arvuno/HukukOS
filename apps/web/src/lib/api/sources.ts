import { request } from './client';
import { LegalSource, LegalSourceList } from './schemas/source';

export const sources = {
  list: (signal?: AbortSignal) => request(LegalSourceList, 'GET', '/sources', undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(LegalSource, 'GET', `/sources/${id}`, undefined, { signal }),
};
