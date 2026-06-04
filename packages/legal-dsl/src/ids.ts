/**
 * Branded IDs for the legal DSL.
 *
 * Every entity in a LegalMatter has a typed ID so two distinct kinds of IDs
 * (e.g. a FactId and an EvidenceId) cannot accidentally be passed in for one
 * another. At runtime they are plain strings prefixed with a short tag for
 * human inspection (e.g. `mtr_…`, `fct_…`, `evd_…`).
 */
import { z } from 'zod';

declare const __brand: unique symbol;
type Brand<T, B> = T & { readonly [__brand]: B };

export type MatterId = Brand<string, 'MatterId'>;
export type PartyId = Brand<string, 'PartyId'>;
export type FactId = Brand<string, 'FactId'>;
export type EvidenceItemId = Brand<string, 'EvidenceItemId'>;
export type ClaimId = Brand<string, 'ClaimId'>;
export type LegalIssueId = Brand<string, 'LegalIssueId'>;
export type RoutingId = Brand<string, 'RoutingId'>;
export type LegalSourceRefId = Brand<string, 'LegalSourceRefId'>;
export type PrecedentRefId = Brand<string, 'PrecedentRefId'>;
export type PetitionSectionId = Brand<string, 'PetitionSectionId'>;
export type RiskFlagId = Brand<string, 'RiskFlagId'>;
export type MissingQuestionId = Brand<string, 'MissingQuestionId'>;
export type OutputDocumentId = Brand<string, 'OutputDocumentId'>;

export const asMatterId = (s: string): MatterId => s as MatterId;
export const asPartyId = (s: string): PartyId => s as PartyId;
export const asFactId = (s: string): FactId => s as FactId;
export const asEvidenceItemId = (s: string): EvidenceItemId => s as EvidenceItemId;
export const asClaimId = (s: string): ClaimId => s as ClaimId;
export const asLegalIssueId = (s: string): LegalIssueId => s as LegalIssueId;
export const asRoutingId = (s: string): RoutingId => s as RoutingId;
export const asLegalSourceRefId = (s: string): LegalSourceRefId => s as LegalSourceRefId;
export const asPrecedentRefId = (s: string): PrecedentRefId => s as PrecedentRefId;
export const asPetitionSectionId = (s: string): PetitionSectionId => s as PetitionSectionId;
export const asRiskFlagId = (s: string): RiskFlagId => s as RiskFlagId;
export const asMissingQuestionId = (s: string): MissingQuestionId => s as MissingQuestionId;
export const asOutputDocumentId = (s: string): OutputDocumentId => s as OutputDocumentId;

/** Tag prefix → branded id. Kept in one place so IDs are inspectable. */
export const ID_PREFIXES = {
  matter: 'mtr',
  party: 'pty',
  fact: 'fct',
  evidence: 'evd',
  claim: 'clm',
  issue: 'iss',
  routing: 'rtg',
  source: 'src',
  precedent: 'prc',
  section: 'sec',
  risk: 'rsk',
  question: 'qst',
  output: 'out',
} as const;

export type IdPrefix = (typeof ID_PREFIXES)[keyof typeof ID_PREFIXES];

/**
 * Strategy for generating new IDs. Pluggable so tests can produce
 * deterministic ids and production can use crypto.randomUUID().
 */
export interface IdFactory {
  next(prefix: IdPrefix): string;
}

const DEFAULT_RANDOM = (): string => {
  // Lazy import: tests/server may stub crypto. We always read from globalThis
  // to keep this package framework-agnostic.
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto && typeof g.crypto.randomUUID === 'function') {
    return g.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  }
  // Non-cryptographic fallback for environments without crypto.randomUUID.
  // Predictable randomness is acceptable here because the resulting strings
  // are namespaced by prefix and are not used as security tokens.
  const r = (): string =>
    Array.from({ length: 4 }, () => Math.floor(Math.random() * 0x1_0000).toString(16).padStart(4, '0')).join('');
  return r().slice(0, 12);
};

export const defaultIdFactory: IdFactory = {
  next(prefix: IdPrefix): string {
    return `${prefix}_${DEFAULT_RANDOM()}`;
  },
};

/**
 * Build a deterministic id factory for tests. Produces ids like
 * `mtr_0001`, `mtr_0002`, ... per prefix.
 */
export function sequentialIdFactory(start = 1): IdFactory {
  const counters = new Map<string, number>();
  return {
    next(prefix: IdPrefix): string {
      const current = counters.get(prefix) ?? start - 1;
      const next = current + 1;
      counters.set(prefix, next);
      return `${prefix}_${next.toString().padStart(4, '0')}`;
    },
  };
}

/** Zod schema for an id string with a specific prefix. */
export function idSchema(prefix: IdPrefix): z.ZodString {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return z
    .string()
    .min(prefix.length + 2)
    .regex(new RegExp(`^${escaped}_[A-Za-z0-9_-]+$`), `Expected id with prefix "${prefix}_"`);
}
