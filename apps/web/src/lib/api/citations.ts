import { request } from './client';
import { CitationList } from './schemas/citation';

export const citations = {
  listForMatter: (matterId: string, signal?: AbortSignal) =>
    request(CitationList, 'GET', `/v1/matters/${matterId}/citations`, undefined, { signal }),
};
