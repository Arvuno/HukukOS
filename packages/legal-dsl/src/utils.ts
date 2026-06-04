/**
 * Utilities for working with LegalMatter objects.
 *
 * All helpers are pure: they accept a matter (and inputs) and return a new
 * matter without mutating the original. Ids are produced via an injectable
 * `IdFactory` so tests can produce deterministic output.
 */
import type { z } from 'zod';
import {
  CURRENT_DSL_SCHEMA_VERSION,
  LegalMatterSchema,
  type LegalMatter,
} from './matter.js';
import {
  defaultIdFactory,
  ID_PREFIXES,
  type IdFactory,
} from './ids.js';
import { DEFAULT_JURISDICTION, type JurisdictionCode, type LanguageCode } from './jurisdiction.js';
import {
  IntakeChannelSchema,
  type IntakeChannel,
  type UserStory,
  UserStorySchema,
  type UserKind,
} from './intake.js';
import {
  type LegalWorkflowType,
  type WorkflowSnapshot,
  type WorkflowState,
  type WorkflowTransition,
} from './workflows.js';
import { type LegalDomain, TR_DOMAIN_KEYWORDS, isKnownLegalDomain } from './domains.js';
import { FactSchema, type Fact } from './facts.js';
import { EvidenceSchema, type Evidence } from './evidence.js';
import { ClaimSchema, type Claim } from './claims.js';
import { LegalIssueSchema, type LegalIssue } from './issues.js';
import { AuthorityRoutingSchema, type AuthorityRouting } from './authorities.js';
import {
  LegalSourceReferenceSchema,
  PrecedentReferenceSchema,
  type LegalSourceReference,
  type PrecedentReference,
} from './sources.js';
import { PetitionSectionSchema, type PetitionSection } from './petition.js';
import { RiskFlagSchema, type RiskFlag } from './risk.js';
import {
  MissingInformationQuestionSchema,
  type MissingInformationQuestion,
} from './missing.js';
import {
  OutputDocumentMetadataSchema,
  type OutputDocumentMetadata,
} from './documents.js';
import { PartySchema, type Party } from './parties.js';

/** Clock function — pluggable for tests. */
export interface Clock {
  now(): Date;
}

export const defaultClock: Clock = {
  now: () => new Date(),
};

export interface MatterContext {
  ids: IdFactory;
  clock: Clock;
}

export function createMatterContext(overrides: Partial<MatterContext> = {}): MatterContext {
  return {
    ids: overrides.ids ?? defaultIdFactory,
    clock: overrides.clock ?? defaultClock,
  };
}

const isoNow = (clock: Clock): string => clock.now().toISOString();

// ---------------------------------------------------------------------------
// normalizeCitizenInput
// ---------------------------------------------------------------------------

export interface NormalizeCitizenInputOptions {
  language?: LanguageCode;
  channel?: IntakeChannel;
  submitterKind?: UserKind;
  desiredOutcome?: string;
  workingTitle?: string;
  jurisdiction?: JurisdictionCode;
  /** If true, the helper will not run domain keyword detection. */
  skipDomainGuess?: boolean;
}

export interface NormalizedCitizenInput {
  story: UserStory;
  /** Best-guess primary domain or `general_petition` if no signal. */
  guessedDomain: LegalDomain;
  /** All domains a keyword matched, in match order. */
  domainHints: ReadonlyArray<LegalDomain>;
}

/**
 * Take raw citizen text and produce a structured `UserStory` plus a domain
 * hint. The normaliser does NOT call an LLM — it is deterministic so it can
 * run in any environment (server, MCP, worker) without secrets.
 *
 * Normalisation steps:
 * 1. Trim and collapse runs of whitespace.
 * 2. Strip control characters.
 * 3. Limit summary length.
 * 4. Match keyword regexes to suggest a domain.
 */
export function normalizeCitizenInput(
  raw: string,
  ctx: MatterContext,
  options: NormalizeCitizenInputOptions = {},
): NormalizedCitizenInput {
  if (typeof raw !== 'string') {
    throw new TypeError('normalizeCitizenInput: raw input must be a string');
  }
  const trimmed = raw
    // eslint-disable-next-line no-control-regex
    .replace(new RegExp('[\\u0000-\\u0008\\u000B-\\u001F\\u007F]', 'g'), ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (trimmed.length === 0) {
    throw new Error('normalizeCitizenInput: input is empty after normalisation');
  }

  const channel = options.channel ?? 'web';
  IntakeChannelSchema.parse(channel); // surface invalid channel early

  const summary = trimmed.length > 2_000 ? `${trimmed.slice(0, 2_000)}…` : trimmed;

  const hints: LegalDomain[] = [];
  if (!options.skipDomainGuess) {
    for (const [pattern, domain] of TR_DOMAIN_KEYWORDS) {
      if (pattern.test(trimmed) && !hints.includes(domain)) {
        hints.push(domain);
      }
    }
  }
  const guessedDomain: LegalDomain = hints[0] ?? 'general_petition';

  const story: UserStory = UserStorySchema.parse({
    rawInput: trimmed,
    normalizedSummary: summary,
    language: options.language ?? 'tr',
    channel,
    submitterKind: options.submitterKind ?? 'citizen',
    desiredOutcome: options.desiredOutcome,
    workingTitle: options.workingTitle,
    submittedAt: isoNow(ctx.clock),
    containsPII: true,
    metadata: {},
  });

  return {
    story,
    guessedDomain,
    domainHints: hints,
  };
}

// ---------------------------------------------------------------------------
// createEmptyLegalMatter
// ---------------------------------------------------------------------------

export interface CreateEmptyLegalMatterOptions {
  story: UserStory;
  jurisdiction?: JurisdictionCode;
  primaryDomain?: LegalDomain;
  workflowType?: LegalWorkflowType;
  workflowState?: WorkflowState;
  title?: string;
}

export function createEmptyLegalMatter(
  ctx: MatterContext,
  options: CreateEmptyLegalMatterOptions,
): LegalMatter {
  const now = isoNow(ctx.clock);
  const primaryDomain: LegalDomain = options.primaryDomain ?? 'general_petition';
  if (!isKnownLegalDomain(primaryDomain)) {
    // Schema would catch this, but we want a clearer error here.
    throw new Error(`createEmptyLegalMatter: unknown legal domain "${primaryDomain}"`);
  }

  const workflow: WorkflowSnapshot = {
    type: options.workflowType ?? 'unspecified',
    state: options.workflowState ?? 'draft_intake',
    history: [],
  };

  const matter: LegalMatter = LegalMatterSchema.parse({
    id: ctx.ids.next(ID_PREFIXES.matter),
    schemaVersion: CURRENT_DSL_SCHEMA_VERSION,
    jurisdiction: options.jurisdiction ?? DEFAULT_JURISDICTION,
    createdAt: now,
    updatedAt: now,
    title: options.title ?? options.story.workingTitle,
    primaryDomain,
    secondaryDomains: [],
    workflow,
    intake: options.story,
    parties: [],
    facts: [],
    evidence: [],
    claims: [],
    issues: [],
    routing: [],
    legalSources: [],
    precedents: [],
    petitionSections: [],
    riskFlags: [],
    missingQuestions: [],
    outputs: [],
    tags: [],
    metadata: {},
  });

  return matter;
}

// ---------------------------------------------------------------------------
// Add helpers — pure, return a new matter with the entity appended.
// ---------------------------------------------------------------------------

type FactInput = Omit<Fact, 'id'> & { id?: string };
type EvidenceInput = Omit<Evidence, 'id'> & { id?: string };
type ClaimInput = Omit<Claim, 'id'> & { id?: string };
type LegalIssueInput = Omit<LegalIssue, 'id'> & { id?: string };
type AuthorityRoutingInput = Omit<AuthorityRouting, 'id'> & { id?: string };
type LegalSourceReferenceInput = Omit<LegalSourceReference, 'id'> & { id?: string };
type PrecedentReferenceInput = Omit<PrecedentReference, 'id'> & { id?: string };
type PetitionSectionInput = Omit<PetitionSection, 'id'> & { id?: string };
type RiskFlagInput = Omit<RiskFlag, 'id'> & { id?: string };
type MissingInformationQuestionInput = Omit<MissingInformationQuestion, 'id'> & { id?: string };
type OutputDocumentMetadataInput = Omit<OutputDocumentMetadata, 'id'> & { id?: string };
type PartyInput = Omit<Party, 'id'> & { id?: string };

function bump(_matter: LegalMatter, clock: Clock): { updatedAt: string } {
  return { updatedAt: isoNow(clock) };
}

export function addFact(matter: LegalMatter, ctx: MatterContext, input: FactInput): LegalMatter {
  const fact = FactSchema.parse({ ...input, id: input.id ?? ctx.ids.next(ID_PREFIXES.fact) });
  return LegalMatterSchema.parse({
    ...matter,
    facts: [...matter.facts, fact],
    ...bump(matter, ctx.clock),
  });
}

export function addEvidence(
  matter: LegalMatter,
  ctx: MatterContext,
  input: EvidenceInput,
): LegalMatter {
  const evidence = EvidenceSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.evidence),
  });
  return LegalMatterSchema.parse({
    ...matter,
    evidence: [...matter.evidence, evidence],
    ...bump(matter, ctx.clock),
  });
}

export function addClaim(matter: LegalMatter, ctx: MatterContext, input: ClaimInput): LegalMatter {
  const claim = ClaimSchema.parse({ ...input, id: input.id ?? ctx.ids.next(ID_PREFIXES.claim) });
  return LegalMatterSchema.parse({
    ...matter,
    claims: [...matter.claims, claim],
    ...bump(matter, ctx.clock),
  });
}

export function addLegalIssue(
  matter: LegalMatter,
  ctx: MatterContext,
  input: LegalIssueInput,
): LegalMatter {
  const issue = LegalIssueSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.issue),
  });
  return LegalMatterSchema.parse({
    ...matter,
    issues: [...matter.issues, issue],
    ...bump(matter, ctx.clock),
  });
}

export function addRouting(
  matter: LegalMatter,
  ctx: MatterContext,
  input: AuthorityRoutingInput,
): LegalMatter {
  const routing = AuthorityRoutingSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.routing),
  });
  return LegalMatterSchema.parse({
    ...matter,
    routing: [...matter.routing, routing],
    ...bump(matter, ctx.clock),
  });
}

export function addLegalSourceReference(
  matter: LegalMatter,
  ctx: MatterContext,
  input: LegalSourceReferenceInput,
): LegalMatter {
  const source = LegalSourceReferenceSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.source),
  });
  return LegalMatterSchema.parse({
    ...matter,
    legalSources: [...matter.legalSources, source],
    ...bump(matter, ctx.clock),
  });
}

export function addPrecedentReference(
  matter: LegalMatter,
  ctx: MatterContext,
  input: PrecedentReferenceInput,
): LegalMatter {
  const precedent = PrecedentReferenceSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.precedent),
  });
  return LegalMatterSchema.parse({
    ...matter,
    precedents: [...matter.precedents, precedent],
    ...bump(matter, ctx.clock),
  });
}

export function addPetitionSection(
  matter: LegalMatter,
  ctx: MatterContext,
  input: PetitionSectionInput,
): LegalMatter {
  const section = PetitionSectionSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.section),
  });
  return LegalMatterSchema.parse({
    ...matter,
    petitionSections: [...matter.petitionSections, section],
    ...bump(matter, ctx.clock),
  });
}

export function addRiskFlag(
  matter: LegalMatter,
  ctx: MatterContext,
  input: RiskFlagInput,
): LegalMatter {
  const risk = RiskFlagSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.risk),
  });
  return LegalMatterSchema.parse({
    ...matter,
    riskFlags: [...matter.riskFlags, risk],
    ...bump(matter, ctx.clock),
  });
}

export function addMissingQuestion(
  matter: LegalMatter,
  ctx: MatterContext,
  input: MissingInformationQuestionInput,
): LegalMatter {
  const q = MissingInformationQuestionSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.question),
  });
  return LegalMatterSchema.parse({
    ...matter,
    missingQuestions: [...matter.missingQuestions, q],
    ...bump(matter, ctx.clock),
  });
}

export function addOutputDocument(
  matter: LegalMatter,
  ctx: MatterContext,
  input: OutputDocumentMetadataInput,
): LegalMatter {
  const out = OutputDocumentMetadataSchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.output),
  });
  return LegalMatterSchema.parse({
    ...matter,
    outputs: [...matter.outputs, out],
    ...bump(matter, ctx.clock),
  });
}

export function addParty(matter: LegalMatter, ctx: MatterContext, input: PartyInput): LegalMatter {
  const party = PartySchema.parse({
    ...input,
    id: input.id ?? ctx.ids.next(ID_PREFIXES.party),
  });
  return LegalMatterSchema.parse({
    ...matter,
    parties: [...matter.parties, party],
    ...bump(matter, ctx.clock),
  });
}

// ---------------------------------------------------------------------------
// Workflow transitions
// ---------------------------------------------------------------------------

export interface TransitionWorkflowOptions {
  to: WorkflowState;
  reason?: string;
  actor?: WorkflowTransition['actor'];
}

export function transitionWorkflow(
  matter: LegalMatter,
  ctx: MatterContext,
  options: TransitionWorkflowOptions,
): LegalMatter {
  const transition: WorkflowTransition = {
    from: matter.workflow.state,
    to: options.to,
    at: isoNow(ctx.clock),
    ...(options.reason !== undefined ? { reason: options.reason } : {}),
    ...(options.actor !== undefined ? { actor: options.actor } : {}),
  };
  const updated: LegalMatter = LegalMatterSchema.parse({
    ...matter,
    workflow: {
      ...matter.workflow,
      state: options.to,
      history: [...matter.workflow.history, transition],
    },
    ...bump(matter, ctx.clock),
  });
  return updated;
}

// ---------------------------------------------------------------------------
// Serialise / deserialise
// ---------------------------------------------------------------------------

export interface SerializeMatterOptions {
  pretty?: boolean;
}

/**
 * Serialise a LegalMatter to a JSON string. The matter is validated on the
 * way out so callers can be sure the bytes they persist round-trip.
 */
export function serializeMatter(matter: LegalMatter, options: SerializeMatterOptions = {}): string {
  const validated = LegalMatterSchema.parse(matter);
  return JSON.stringify(validated, null, options.pretty ? 2 : 0);
}

/**
 * Parse and validate a JSON string into a LegalMatter. Throws a ZodError
 * with a list of issues if the JSON does not match the schema.
 */
export function deserializeMatter(input: string | unknown): LegalMatter {
  let json: unknown;
  if (typeof input === 'string') {
    try {
      json = JSON.parse(input);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`deserializeMatter: input is not valid JSON: ${message}`);
    }
  } else {
    json = input;
  }
  return LegalMatterSchema.parse(json);
}

/**
 * `deserializeMatter`'s safe variant — returns a Result-like discriminated
 * object instead of throwing. Useful for boundaries (HTTP, MCP) where we
 * want to map errors to typed responses.
 */
export type ParseMatterResult =
  | { ok: true; matter: LegalMatter }
  | { ok: false; error: z.ZodError | Error };

export function safeDeserializeMatter(input: string | unknown): ParseMatterResult {
  try {
    let json: unknown;
    if (typeof input === 'string') {
      json = JSON.parse(input);
    } else {
      json = input;
    }
    const parsed = LegalMatterSchema.safeParse(json);
    if (parsed.success) {
      return { ok: true, matter: parsed.data };
    }
    return { ok: false, error: parsed.error };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err : new Error(String(err)) };
  }
}
