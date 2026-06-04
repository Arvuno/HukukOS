import type { ConfidenceFlag } from '../types/flags.js';

const EN_LABELS: Record<ConfidenceFlag, string> = {
  weak_source_support: 'Weak source support',
  outdated_source: 'Outdated source',
  conflicting_source: 'Conflicting source detected',
  missing_direct_precedent: 'No direct precedent found',
  unofficial_source: 'Unofficial source',
  low_confidence: 'Low overall confidence',
};

/**
 * Format a single confidence flag for human display in English.
 * If `evidence` is provided, it is appended in parentheses.
 */
export function formatFlag(flag: ConfidenceFlag, evidence: string | undefined): string {
  const base = EN_LABELS[flag];
  if (!evidence) return base;
  return `${base} (${evidence})`;
}
