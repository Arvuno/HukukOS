import type { RetrievalCandidateRow } from '../retrieval-candidate.js';

export interface RelevanceContext {
  matterLegalSourceIds: Set<string>;
  matterPrecedentIds: Set<string>;
  rerankerConfidence: number;
}

const SURFACE_BOOST = 0.05;
const CITED_BOOST = 0.03;
const RERANK_PENALTY = 0.10;

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

/**
 * Spec §5.1:
 *   base   = max over surfaces of per-surface score
 *   boost  = +0.05 if 2+ distinct surfaces surfaced the row
 *            +0.03 if any of the matter's legalSources or precedents is this row
 *            -0.10 if reranker rejected (confidence < 0.3)
 *   result = clamp(base * (1 + boost), 0, 1)
 */
export function scoreRelevance(
  row: RetrievalCandidateRow,
  ctx: RelevanceContext,
): number {
  const scores = Object.values(row.perSurfaceScore);
  if (scores.length === 0) return 0;
  const base = Math.max(...scores);

  let boost = 0;
  if (new Set(row.surface).size >= 2) boost += SURFACE_BOOST;
  if (ctx.matterLegalSourceIds.has(row.sourceId)) boost += CITED_BOOST;
  if (ctx.matterPrecedentIds.has(row.precedentId ?? '')) boost += CITED_BOOST;
  if (ctx.rerankerConfidence < 0.3) boost -= RERANK_PENALTY;

  return clamp(base * (1 + boost), 0, 1);
}
