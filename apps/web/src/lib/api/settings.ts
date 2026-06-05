import type { z } from 'zod';
import { request } from './client';
import { Settings, type SettingsPatch } from './schemas/setting';

export const settings = {
  get: (signal?: AbortSignal) => request(Settings, 'GET', '/v1/settings', undefined, { signal }),
  patch: (body: z.infer<typeof SettingsPatch>) => request(Settings, 'PATCH', '/v1/settings', body),
};
