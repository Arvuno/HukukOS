import type { RetrievalCandidateRow } from '../retrieval-candidate.js';
import type { Clock } from '../clock.js';

/**
 * Spec §5.3 — exponential decay with a 5-year half-life.
 *
 *   score = 0.5 ^ (age_years / 5)
 *
 * Edge cases:
 *   - missing publishedAt              → 0.5 (neutral)
 *   - publishedAt in the future        → 1.0 (no penalty for future dates)
 *   - score is clamped to [0, 1]
 *
 * Time source is injected via `Clock` for deterministic tests.
 */

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;
const HALF_LIFE_YEARS = 5;
const NEUTRAL = 0.5;
const FLOOR = 0;
const CEIL = 1;

function clamp(n: number): number {
  return Math.max(FLOOR, Math.min(CEIL, n));
}

export function scoreFreshness(row: RetrievalCandidateRow, clock: Clock): number {
  const pub = row.publishedAt;
  if (!pub) return NEUTRAL;

  const now = clock.now();
  const ageMs = now.getTime() - pub.getTime();

  // Future or "now" → return ceiling.
  if (ageMs <= 0) return CEIL;

  const ageYears = ageMs / MS_PER_YEAR;
  const raw = Math.pow(0.5, ageYears / HALF_LIFE_YEARS);
  return clamp(raw);
}
