import type { z } from 'zod';
import { request } from './client';
import { Matter, type MatterCreate, MatterList } from './schemas/matter';

export const matters = {
  list: (signal?: AbortSignal) => request(MatterList, 'GET', '/matters', undefined, { signal }),
  get: (id: string, signal?: AbortSignal) => request(Matter, 'GET', `/matters/${id}`, undefined, { signal }),
  create: (input: z.infer<typeof MatterCreate>) => request(Matter, 'POST', '/matters', input),
};
