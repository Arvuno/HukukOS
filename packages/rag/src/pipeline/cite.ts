import type { Citation } from '../types/citation.js';
import type { RetrievalResultRow } from '../types/result.js';
import { newRequestId } from '@hukukos/observability';

export type CiteRowInput = RetrievalResultRow;

export interface BuildCitationsOptions {
  includeUnofficial?: boolean;
  minCompositeScore?: number;
}

export interface BuildCitationsResult {
  citations: Citation[];
  rejected: Array<{ ordinal: number; reason: string }>;
}

let counter = 0;
function newCiteId(): string {
  counter += 1;
  return `cite_${counter.toString().padStart(6, '0')}_${newRequestId().slice(0, 8)}`;
}

export function buildCitation(row: RetrievalResultRow): Citation | null {
  if (row.kind === 'explanation') return null;
  if (!row.matchedText || row.matchedText.length < 8) return null;

  const parts: string[] = [];
  if (row.officialIdentifier) parts.push(row.officialIdentifier);
  else if (row.canonicalUrl) parts.push(row.canonicalUrl);
  if (row.date) parts.push(row.date);
  const fullReference = [row.title, ...parts].join(' · ');

  return {
    id: newCiteId(),
    sourceId: row.sourceId,
    documentId: row.documentId,
    chunkId: row.chunkId,
    precedentId: row.precedentId,
    label: row.title,
    quote: row.matchedText,
    canonicalUrl: row.canonicalUrl,
    officialIdentifier: row.officialIdentifier,
    court: row.court,
    chamber: row.chamber,
    date: row.date,
    authorityScore: row.authorityScore,
    freshnessScore: row.freshnessScore,
    fullReference,
  };
}

export function buildCitations(
  rows: RetrievalResultRow[],
  options: BuildCitationsOptions = {},
): BuildCitationsResult {
  const includeUnofficial = options.includeUnofficial ?? false;
  const minScore = options.minCompositeScore ?? 0.30;

  const citations: Citation[] = [];
  const rejected: Array<{ ordinal: number; reason: string }> = [];

  for (const row of rows) {
    if (row.kind === 'explanation') {
      rejected.push({ ordinal: row.ordinal, reason: 'explanation row' });
      continue;
    }
    if (row.flags.includes('unofficial_source') && !includeUnofficial) {
      rejected.push({ ordinal: row.ordinal, reason: 'unofficial source' });
      continue;
    }
    if (row.compositeScore < minScore) {
      rejected.push({ ordinal: row.ordinal, reason: `compositeScore ${row.compositeScore} < ${minScore}` });
      continue;
    }
    if (!row.matchedText || row.matchedText.length < 8) {
      rejected.push({ ordinal: row.ordinal, reason: 'quote too short' });
      continue;
    }
    const c = buildCitation(row);
    if (c) citations.push(c);
    else rejected.push({ ordinal: row.ordinal, reason: 'could not build citation' });
  }

  return { citations, rejected };
}
