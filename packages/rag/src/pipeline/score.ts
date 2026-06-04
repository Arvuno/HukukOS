import type { Clock } from '../clock.js';
import type { RetrievalCandidateRow } from '../retrieval-candidate.js';
import type { RetrievalResultRow } from '../types/result.js';
import { scoreRelevance, type RelevanceContext } from '../scoring/relevance.js';
import { scoreAuthority } from '../scoring/authority.js';
import { scoreFreshness } from '../scoring/freshness.js';
import { scoreComposite, type CompositeInputs } from '../scoring/composite.js';

export interface ScoreContext {
  matterLegalSourceIds: Set<string>;
  matterPrecedentIds: Set<string>;
  rerankerConfidence: number;
  clock: Clock;
  ordinal: number;
}

export function scoreCandidate(c: RetrievalCandidateRow, ctx: ScoreContext): RetrievalResultRow {
  const relCtx: RelevanceContext = {
    matterLegalSourceIds: ctx.matterLegalSourceIds,
    matterPrecedentIds: ctx.matterPrecedentIds,
    rerankerConfidence: ctx.rerankerConfidence,
  };
  const relevance = scoreRelevance(c, relCtx);
  const authority = scoreAuthority(c);
  const freshness = scoreFreshness(c, ctx.clock);
  const compositeInputs: CompositeInputs = { relevance, authority, freshness };
  const composite = scoreComposite(compositeInputs);

  return {
    ordinal: ctx.ordinal,
    kind: c.kind,
    sourceId: c.sourceId,
    documentId: c.documentId,
    chunkId: c.chunkId,
    precedentId: c.precedentId,
    title: c.title,
    canonicalUrl: c.sourceMeta.canonicalUrl,
    officialIdentifier: c.sourceMeta.officialIdentifier,
    court: c.court,
    chamber: c.chamber,
    date: c.publishedAt?.toISOString(),
    matchedText: c.text.slice(0, 240),
    headingPath: c.headingPath,
    surface: c.surface,
    relevanceScore: relevance,
    authorityScore: authority,
    freshnessScore: freshness,
    compositeScore: composite,
    reasoning: `matched via ${c.surface.join('+')}; relevance=${relevance.toFixed(2)} authority=${authority.toFixed(2)} freshness=${freshness.toFixed(2)}`,
    flags: [],
    citation: null,
  };
}
