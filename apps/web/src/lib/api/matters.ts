import { request } from './client';
import { LegalMatter, LegalMatterList } from './schemas/matter';
import type { CreateLegalMatterT, IntakeRequestT } from './schemas/matter';

export const matters = {
  list: (signal?: AbortSignal) =>
    request(LegalMatterList, 'GET', '/v1/matters', undefined, { signal }),

  get: (id: string, signal?: AbortSignal) =>
    request(LegalMatter, 'GET', `/v1/matters/${id}`, undefined, { signal }),

  create: (input: CreateLegalMatterT, signal?: AbortSignal) =>
    request(LegalMatter, 'POST', '/v1/matters', input, { signal }),

  patch: (id: string, body: Partial<CreateLegalMatterT>, signal?: AbortSignal) =>
    request(LegalMatter, 'PATCH', `/v1/matters/${id}`, body, { signal }),

  intake: (id: string, body: IntakeRequestT, signal?: AbortSignal) =>
    request(LegalMatter, 'POST', `/v1/matters/${id}/intake`, body, { signal }),
};
