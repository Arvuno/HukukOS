import type { z } from 'zod';
import { request } from './client';
import { Settings, SettingsPatch } from './schemas/setting';

export const settings = {
  get: (signal?: AbortSignal) => request(Settings, 'GET', '/settings', undefined, { signal }),
  patch: (body: z.infer<typeof SettingsPatch>) => request(Settings, 'PATCH', '/settings', body),
};
