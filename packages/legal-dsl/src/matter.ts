/**
 * LegalMatter — the root of the Legal DSL.
 *
 * Every artefact HukukOS generates (drafts, MCP tool replies, DOCX outputs)
 * is traceable to one and only one LegalMatter. The matter aggregates intake,
 * structured facts/claims, classification, routing, sources, generated
 * sections, and lifecycle state.
 *
 * Invariants
 * - `schemaVersion` is set at creation and is the only safe key to switch on
 *   for migration logic.
 * - `intake.rawInput` is the source of truth and MUST NOT be edited after
 *   creation (treat it like an event log entry).
 * - All ids inside the matter use the typed prefixes from `ids.ts`.
 * - `workflow.history` is append-only.
 * - `outputs[*].isDraft` is always `true` — finalisation lives outside the DSL.
 */
import { z } from 'zod';
import { JurisdictionCodeSchema } from './jurisdiction.js';
import { LegalDomainSchema } from './domains.js';
import { WorkflowSnapshotSchema } from './workflows.js';
import { PartySchema } from './parties.js';
import { FactSchema } from './facts.js';
import { EvidenceSchema } from './evidence.js';
import { ClaimSchema } from './claims.js';
import { LegalIssueSchema } from './issues.js';
import { AuthorityRoutingSchema } from './authorities.js';
import {
  LegalSourceReferenceSchema,
  PrecedentReferenceSchema,
} from './sources.js';
import { PetitionSectionSchema } from './petition.js';
import { RiskFlagSchema } from './risk.js';
import { MissingInformationQuestionSchema } from './missing.js';
import { OutputDocumentMetadataSchema } from './documents.js';
import { UserStorySchema } from './intake.js';
import {
  ISODateTimeSchema,
  MetadataSchema,
  ShortLabelSchema,
} from './primitives.js';
import { idSchema, ID_PREFIXES } from './ids.js';

/** Bumped only via a documented migration in `docs/architecture/legal-dsl.md`. */
export const CURRENT_DSL_SCHEMA_VERSION = '1.0' as const;
export const DSLSchemaVersionSchema = z.enum(['1.0']);
export type DSLSchemaVersion = z.infer<typeof DSLSchemaVersionSchema>;

export const LegalMatterSchema = z
  .object({
    id: idSchema(ID_PREFIXES.matter),
    schemaVersion: DSLSchemaVersionSchema,
    jurisdiction: JurisdictionCodeSchema,
    createdAt: ISODateTimeSchema,
    updatedAt: ISODateTimeSchema,
    /** Optional, user-friendly title. Defaults to `intake.workingTitle`. */
    title: ShortLabelSchema.optional(),
    /** Primary legal domain for the matter. */
    primaryDomain: LegalDomainSchema,
    /** Secondary domains the matter touches (e.g. KVKK + İYS). */
    secondaryDomains: z.array(LegalDomainSchema).default([]),
    /** Workflow type + state + transition log. */
    workflow: WorkflowSnapshotSchema,
    /** Raw + normalised intake. */
    intake: UserStorySchema,
    /** All parties. The submitter must appear as `isSelf: true` if present. */
    parties: z.array(PartySchema).default([]),
    /** Structured facts in chronological order. */
    facts: z.array(FactSchema).default([]),
    /** Evidence items. */
    evidence: z.array(EvidenceSchema).default([]),
    /** Claims (what the user wants). */
    claims: z.array(ClaimSchema).default([]),
    /** Issue classification. */
    issues: z.array(LegalIssueSchema).default([]),
    /** Candidate routings. Exactly zero or one should be marked `isPrimary`. */
    routing: z.array(AuthorityRoutingSchema).default([]),
    /** Statute / article references. */
    legalSources: z.array(LegalSourceReferenceSchema).default([]),
    /** Precedent references. */
    precedents: z.array(PrecedentReferenceSchema).default([]),
    /** Petition sections (input to the document generator). */
    petitionSections: z.array(PetitionSectionSchema).default([]),
    /** Risk flags. */
    riskFlags: z.array(RiskFlagSchema).default([]),
    /** Missing-information questions. */
    missingQuestions: z.array(MissingInformationQuestionSchema).default([]),
    /** Generated outputs. Always `isDraft: true`. */
    outputs: z.array(OutputDocumentMetadataSchema).default([]),
    /** Free-form lawyer notes. */
    notes: z.string().max(20_000).optional(),
    tags: z.array(ShortLabelSchema).default([]),
    metadata: MetadataSchema.default({}),
  })
  .superRefine((m, ctx) => {
    // Invariant: at most one primary routing.
    const primaryCount = m.routing.filter((r) => r.isPrimary).length;
    if (primaryCount > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Exactly zero or one routing may be primary; found ${primaryCount}`,
        path: ['routing'],
      });
    }
    // Invariant: at most one self-party.
    const selfCount = m.parties.filter((p) => p.isSelf).length;
    if (selfCount > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `At most one party may have isSelf=true; found ${selfCount}`,
        path: ['parties'],
      });
    }
    // Invariant: updatedAt must be >= createdAt.
    if (m.updatedAt < m.createdAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `updatedAt (${m.updatedAt}) must be >= createdAt (${m.createdAt})`,
        path: ['updatedAt'],
      });
    }
  });
export type LegalMatter = z.infer<typeof LegalMatterSchema>;
