import { z } from 'zod';
import { NonEmptyString } from './common';

export const Settings = z.object({
  displayName: NonEmptyString,
  email: z.string().email(),
  mode: z.enum(['citizen', 'lawyer']),
  theme: z.enum(['light', 'dark', 'system']),
  notifications: z.object({
    agentStepComplete: z.boolean(),
    citationAdded: z.boolean(),
    exportReady: z.boolean(),
  }),
});
export type SettingsT = z.infer<typeof Settings>;

export const SettingsPatch = Settings.partial();
export type SettingsPatchT = z.infer<typeof SettingsPatch>;
