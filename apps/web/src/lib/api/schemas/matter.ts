import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';
import { Confidence } from './citation';

export const MatterStatus = z.enum([
  'draft', 'intake_in_progress', 'in_review', 'ready_to_file', 'filed', 'closed',
]);
export type MatterStatusT = z.infer<typeof MatterStatus>;

export const Jurisdiction = z.enum(['TR', 'EU', 'INTL']);
export type JurisdictionT = z.infer<typeof Jurisdiction>;

// Wire shape: matches apps/api/src/routes/matters.ts and openapi/spec.ts.
export const LegalMatter = z.object({
  id: Id,
  title: NonEmptyString,
  jurisdiction: Jurisdiction,
  domain: z.string().nullable().default(null),
  workflowType: z.string().nullable().default(null),
  status: z.string().default('draft'),
  structuredDslJson: z.record(z.string(), z.unknown()).default({}),
  dslSchemaVersion: z.string().default('1.0'),
  createdBy: z.string().uuid().optional(),
  organizationId: z.string().uuid().nullable().optional(),
  createdAt: IsoDateString,
  updatedAt: IsoDateString,
});
export type LegalMatterT = z.infer<typeof LegalMatter>;

export const CreateLegalMatter = z.object({
  title: NonEmptyString,
  jurisdiction: Jurisdiction.default('TR'),
  domain: z.string().optional(),
  workflowType: z.string().optional(),
  status: z.string().optional(),
  structuredDslJson: z.record(z.string(), z.unknown()).default({}),
  dslSchemaVersion: z.string().default('1.0'),
  organizationId: z.string().uuid().nullable().optional(),
});
export type CreateLegalMatterT = z.infer<typeof CreateLegalMatter>;

export const LegalMatterList = z.object({
  items: z.array(LegalMatter),
  nextCursor: z.string().uuid().nullable().optional(),
});
export type LegalMatterListT = z.infer<typeof LegalMatterList>;

export const IntakeRequest = z.object({
  story: z.string().min(3).max(20_000),
  structuredDslJson: z.record(z.string(), z.unknown()).optional(),
});
export type IntakeRequestT = z.infer<typeof IntakeRequest>;

export const Party = z.object({
  id: Id,
  name: NonEmptyString,
  role: z.enum(['plaintiff', 'defendant', 'applicant', 'respondent', 'third_party', 'observer']),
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

// UI projection: derived from LegalMatter.structuredDslJson by a helper.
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

// Back-compat re-exports so existing callers (wizard, etc.) keep working.
export const MatterCreate = CreateLegalMatter;
export type MatterCreateT = CreateLegalMatterT;
export const MatterList = LegalMatterList;
