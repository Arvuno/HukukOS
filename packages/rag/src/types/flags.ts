/**
 * Confidence flags — surfaced on every retrieval run.
 *
 * Row-level flags (outdated_source, unofficial_source) live on each
 * RetrievalResultRow. Run-level flags (weak_source_support,
 * conflicting_source, missing_direct_precedent, low_confidence) live
 * on the ConfidenceReport returned alongside the result set.
 */
export const CONFIDENCE_FLAGS = [
  'weak_source_support',
  'outdated_source',
  'conflicting_source',
  'missing_direct_precedent',
  'unofficial_source',
  'low_confidence',
] as const;

export type ConfidenceFlag = (typeof CONFIDENCE_FLAGS)[number];

export interface ConfidenceReport {
  flags: ConfidenceFlag[];
  /** Per-flag evidence, e.g. { outdated_source: 'effective 1990-01-01' }. */
  evidence: Partial<Record<ConfidenceFlag, string>>;
  /** Overall 0..1 confidence. */
  confidenceScore: number;
}
