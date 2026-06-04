import type { Citation } from './citation.js';
import type { ConfidenceFlag } from './flags.js';
import type { RetrievalSurface } from '../retrieval-candidate.js';

export type RetrievalHitKind = 'legislation' | 'precedent' | 'explanation';

/**
 * The canonical retrieval result object. Every public retrieval API
 * returns an array of these. All score fields are 0..1. The `citation`
 * field is the rich Citation ready to bind into a document; it is null
 * only for explanation rows.
 */
export interface RetrievalResultRow {
  /** Stable ordinal within a run: 0, 1, 2 … so citations like [3] are stable. */
  ordinal: number;
  kind: RetrievalHitKind;

  sourceId: string;
  documentId?: string;
  chunkId?: string;
  precedentId?: string;

  title: string;
  canonicalUrl?: string;
  officialIdentifier?: string;
  court?: string;
  chamber?: string;
  date?: string;

  matchedText: string;
  headingPath: string[];
  surface: RetrievalSurface[];

  relevanceScore: number;
  authorityScore: number;
  freshnessScore: number;
  compositeScore: number;

  reasoning: string;
  flags: ConfidenceFlag[];

  citation: Citation | null;
}
