import type { FullTextHit } from '../adapters/full-text/types.js';
import type { VectorSearchHit } from '../adapters/vector/types.js';
import type { PrecedentRow } from '../repositories/precedent.repository.js';
import type { RetrievalCandidateRow, RetrievalSurface } from '../retrieval-candidate.js';

export function normalizeLegislation(
  fts: FullTextHit[],
  vec: VectorSearchHit[],
): RetrievalCandidateRow[] {
  const byChunk = new Map<string, RetrievalCandidateRow>();
  for (const h of fts) merge(byChunk, h, 'fts');
  for (const h of vec) merge(byChunk, h, 'vector');
  return Array.from(byChunk.values());
}

function merge(
  byChunk: Map<string, RetrievalCandidateRow>,
  h: FullTextHit | VectorSearchHit,
  surface: RetrievalSurface,
): void {
  const existing = byChunk.get(h.chunkId);
  if (existing) {
    existing.perSurfaceScore[surface] = h.score;
    if (!existing.surface.includes(surface)) existing.surface.push(surface);
    return;
  }
  byChunk.set(h.chunkId, {
    sourceId: h.sourceId,
    documentId: h.documentId,
    chunkId: h.chunkId,
    kind: 'legislation',
    title: h.text.slice(0, 80),
    text: h.text,
    headingPath: h.headingPath,
    articleNumber: h.articleNumber,
    publishedAt: h.publishedAt,
    effectiveTo: h.effectiveTo,
    sourceMeta: {
      isActive: h.sourceMeta.isActive,
      sourceType: 'kanun', // refined later from sources repo if available
      authority: h.sourceMeta.authority,
      canonicalUrl: h.sourceMeta.canonicalUrl,
      officialIdentifier: h.sourceMeta.officialIdentifier,
    },
    perSurfaceScore: { [surface]: h.score },
    surface: [surface],
  });
}

export function normalizePrecedent(row: PrecedentRow): RetrievalCandidateRow {
  return {
    sourceId: row.court,
    precedentId: row.id,
    kind: 'precedent',
    title: row.title,
    text: row.summary ?? row.title,
    headingPath: [],
    court: row.court,
    chamber: row.chamber,
    publishedAt: row.decisionDate,
    effectiveTo: null,
    sourceMeta: {
      isActive: true,
      sourceType: 'court_decision',
      canonicalUrl: row.canonicalUrl,
    },
    perSurfaceScore: { 'source-adapter': 0.5 },
    surface: ['source-adapter'],
  };
}
