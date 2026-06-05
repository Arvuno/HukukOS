import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const SourceType = z.enum(['mevzuat', 'ictihat', 'ictihat_birlestirme', 'makale', 'resmi_gazete']);
export type SourceTypeT = z.infer<typeof SourceType>;

export const LegalSource = z.object({
  id: Id,
  title: NonEmptyString,
  type: SourceType,
  jurisdiction: z.literal('TR'),
  reference: z.string().optional(),
  url: z.string().url().optional(),
  lastSyncAt: IsoDateString,
  entryCount: z.number().int().nonnegative(),
  status: z.enum(['active', 'stale', 'disabled']),
});
export type LegalSourceT = z.infer<typeof LegalSource>;

export const LegalSourceList = z.array(LegalSource);
