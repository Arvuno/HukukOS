import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';
import { Confidence } from './citation';

export const MatterStatus = z.enum(['draft', 'intake_in_progress', 'in_review', 'ready_to_file', 'filed', 'closed']);
export type MatterStatusT = z.infer<typeof MatterStatus>;

export const PartyRole = z.enum(['plaintiff', 'defendant', 'applicant', 'respondent', 'third_party', 'observer']);
export type PartyRoleT = z.infer<typeof PartyRole>;

export const Party = z.object({
  id: Id,
  name: NonEmptyString,
  role: PartyRole,
  isOurClient: z.boolean(),
  contact: z.string().optional(),
});
export type PartyT = z.infer<typeof Party>;

export const Fact = z.object({
  key: NonEmptyString,
  value: z.string(),
  source: z.string().optional(),
  confidence: Confidence.optional(),
});
export type FactT = z.infer<typeof Fact>;

export const Matter = z.object({
  id: Id,
  title: NonEmptyString,
  status: MatterStatus,
  workflowType: NonEmptyString,
  domain: NonEmptyString,
  jurisdiction: z.literal('TR'),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
  parties: z.array(Party),
  facts: z.array(Fact),
  summary: z.string().optional(),
});
export type MatterT = z.infer<typeof Matter>;

export const MatterCreate = z.object({
  title: NonEmptyString,
  workflowType: NonEmptyString,
  domain: NonEmptyString,
  facts: z.array(Fact),
  parties: z.array(Party).min(1),
});
export type MatterCreateT = z.infer<typeof MatterCreate>;

export const MatterList = z.array(Matter);
