import { z } from 'zod';
import { Id, NonEmptyString } from './common';

export const Template = z.object({
  id: Id,
  templateId: NonEmptyString,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  title: NonEmptyString,
  description: z.string(),
  domain: NonEmptyString,
  jurisdiction: z.literal('TR'),
  tone: z.enum(['citizen_friendly', 'lawyer_professional']),
});
export type TemplateT = z.infer<typeof Template>;

export const TemplateList = z.array(Template);
