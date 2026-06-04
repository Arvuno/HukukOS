import type { RetrievalCandidateRow } from '../retrieval-candidate.js';

/**
 * Spec §5.2 — table-driven authority scoring.
 *
 * Base scores by sourceType (legislation):
 *   kanun       1.00
 *   khk         0.95
 *   yonetmelik  0.90
 *   teblig      0.80
 *
 * Base scores by sourceType (precedent):
 *   court_decision (binding)     0.85
 *   court_decision (persuasive)  0.70
 *
 * Generic sourceType buckets:
 *   guideline  0.65
 *   unofficial 0.30
 *   other      0.55
 *
 * Modifiers:
 *   isActive=false                → 0.10 (repealed sources are still citable but heavily penalised)
 *   missing officialIdentifier AND canonicalUrl → cap at 0.40
 *   known authority (in KNOWN_AUTHORITIES)       → +0.05
 *
 * Final result is clamped to [0, 1].
 */

export type AuthoritySourceType =
  | 'kanun'
  | 'khk'
  | 'yonetmelik'
  | 'teblig'
  | 'court_decision'
  | 'guideline'
  | 'unofficial'
  | 'other';

const BASE_SCORES: Record<AuthoritySourceType, number> = {
  kanun: 1.0,
  khk: 0.95,
  yonetmelik: 0.9,
  teblig: 0.8,
  court_decision: 0.7, // default to persuasive; binding is detected in computeBase
  guideline: 0.65,
  unofficial: 0.3,
  other: 0.55,
};

const COURT_BINDING_BONUS = 0.15; // 0.70 (persuasive) → 0.85 (binding)
const INACTIVE_PENALTY = 0.1;
const MISSING_IDENTIFIER_CAP = 0.4;
const KNOWN_AUTHORITY_BOOST = 0.05;
const MIN_FLOOR = 0;
const MAX_CEIL = 1;

function clamp(n: number): number {
  return Math.max(MIN_FLOOR, Math.min(MAX_CEIL, n));
}

function computeBase(row: RetrievalCandidateRow): number {
  const st = row.sourceMeta.sourceType as AuthoritySourceType;
  if (st === 'court_decision') {
    return BASE_SCORES.court_decision + (row.sourceMeta.binding === true ? COURT_BINDING_BONUS : 0);
  }
  return BASE_SCORES[st] ?? BASE_SCORES.other;
}

/**
 * Well-known authorities (Courts, primary publishers, official journals).
 * Used to give a small +0.05 boost when the row references one of these.
 */
export const KNOWN_AUTHORITIES: ReadonlySet<string> = new Set([
  'yargitay',
  'danistay',
  'anayasa_mahkemesi',
  'resmi_gazete',
  'mevzuat_gov_tr',
  'uyusmazlik_mahkemesi',
]);

function isKnownAuthority(row: RetrievalCandidateRow): boolean {
  if (row.sourceMeta.authorityId && KNOWN_AUTHORITIES.has(row.sourceMeta.authorityId)) return true;
  if (row.court && KNOWN_AUTHORITIES.has(row.court.toLowerCase())) return true;
  return false;
}

function hasIdentifierAndUrl(row: RetrievalCandidateRow): boolean {
  return Boolean(row.sourceMeta.canonicalUrl) && Boolean(row.sourceMeta.officialIdentifier);
}

export function scoreAuthority(row: RetrievalCandidateRow): number {
  // 1. Inactive sources are heavily penalised regardless of source type.
  if (row.sourceMeta.isActive === false) return INACTIVE_PENALTY;

  // 2. Base from sourceType (with court binding modifier).
  let score = computeBase(row);

  // 3. If neither officialIdentifier nor canonicalUrl is present, cap at 0.40.
  if (!hasIdentifierAndUrl(row)) {
    score = Math.min(score, MISSING_IDENTIFIER_CAP);
  }

  // 4. Known-authority boost.
  if (isKnownAuthority(row)) {
    score += KNOWN_AUTHORITY_BOOST;
  }

  return clamp(score);
}
