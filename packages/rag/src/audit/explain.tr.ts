import type { ConfidenceFlag } from '../types/flags.js';

const TR_LABELS: Record<ConfidenceFlag, string> = {
  weak_source_support: 'Kaynak desteği zayıf',
  outdated_source: 'Kaynak güncel değil',
  conflicting_source: 'Çelişen kaynak tespit edildi',
  missing_direct_precedent: 'Doğrudan emsal kararı bulunamadı',
  unofficial_source: 'Resmî olmayan kaynak',
  low_confidence: 'Genel güven düşük',
};

/**
 * Format a single confidence flag for human display in Turkish.
 * If `evidence` is provided, it is appended in parentheses.
 */
export function formatFlag(flag: ConfidenceFlag, evidence: string | undefined): string {
  const base = TR_LABELS[flag];
  if (!evidence) return base;
  return `${base} (${evidence})`;
}
