import { request } from './client';
import { TemplateList } from './schemas/template';

export const templates = {
  list: (signal?: AbortSignal) => request(TemplateList, 'GET', '/v1/templates', undefined, { signal }),
};
