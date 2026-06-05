import type { SettingsT } from '@/lib/api/schemas/setting';

export const defaultSettings: SettingsT = {
  displayName: 'Demo Kullanıcı',
  email: 'demo@hukukos.local',
  mode: 'citizen',
  theme: 'system',
  notifications: { agentStepComplete: true, citationAdded: true, exportReady: true },
};
