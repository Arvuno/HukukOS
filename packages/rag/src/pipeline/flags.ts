import type { LegalDomain } from '@hukukos/legal-dsl';
import type { ConfidenceFlag, ConfidenceReport } from '../types/flags.js';
import type { RetrievalResultRow } from '../types/result.js';
import type { RetrievalCandidateRow } from '../retrieval-candidate.js';

const VOLATILE_DOMAINS: ReadonlySet<LegalDomain> = new Set([
  'consumer_law',
  'kvkk_data_protection',
  'commercial_electronic_communication',
  'banking_complaint',
]);

const PRECEDENT_DOMAINS: ReadonlySet<LegalDomain> = new Set([
  'family_law',
  'labor_law',
  'consumer_law',
]);

export const CONFIDENCE_WEIGHTS: Record<ConfidenceFlag, number> = {
  weak_source_support: 0.30,
  outdated_source: 0.15,
  conflicting_source: 0.35,
  missing_direct_precedent: 0.20,
  unofficial_source: 0.20,
  low_confidence: 0,
};

export function evaluateRowFlags(c: RetrievalCandidateRow, now: Date): ConfidenceFlag[] {
  const out: ConfidenceFlag[] = [];
  if (c.effectiveTo && c.effectiveTo.getTime() < now.getTime()) out.push('outdated_source');
  if (
    !c.sourceMeta.isActive ||
    (!c.sourceMeta.officialIdentifier &&
      !c.sourceMeta.canonicalUrl &&
      c.sourceMeta.sourceType !== 'court_decision')
  ) {
    out.push('unofficial_source');
  }
  return out;
}

export interface EvaluateRunInput {
  rows: RetrievalResultRow[];
  matterDomain?: LegalDomain;
  precedentCount: number;
}

export function evaluateRunFlags(input: EvaluateRunInput): ConfidenceReport {
  const flags: ConfidenceFlag[] = [];
  const evidence: Partial<Record<ConfidenceFlag, string>> = {};

  // weak_source_support
  const allWeak = input.rows.length > 0 && input.rows.every((r) => r.relevanceScore < 0.40);
  const distinctSources = new Set(input.rows.map((r) => r.sourceId)).size;
  if (allWeak || distinctSources < 2) {
    flags.push('weak_source_support');
    evidence.weak_source_support = `${input.rows.length} hits, ${distinctSources} distinct sources`;
  }

  // missing_direct_precedent
  if (input.matterDomain && PRECEDENT_DOMAINS.has(input.matterDomain) && input.precedentCount === 0) {
    flags.push('missing_direct_precedent');
    evidence.missing_direct_precedent = `domain ${input.matterDomain} expects precedents; 0 found`;
  }

  // low_confidence — any 2+ flags OR confidenceScore < 0.40
  const weightSum = flags.reduce((s, f) => s + CONFIDENCE_WEIGHTS[f], 0);
  const confidenceScore = Math.max(0, 1 - Math.min(1, weightSum));
  if (flags.length >= 2 || confidenceScore < 0.40) {
    flags.push('low_confidence');
    evidence.low_confidence = `${flags.length} upstream flags, score=${confidenceScore.toFixed(2)}`;
  }

  return { flags, evidence, confidenceScore };
}

// Re-exported for future use in row-level volatile-domain checks.
export { VOLATILE_DOMAINS };
