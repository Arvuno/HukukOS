/**
 * Paragraph fallback chunker.
 *
 * Used when no structural markers (headings, articles, decision sections)
 * can be recovered. Splits on blank lines, merges very small paragraphs
 * up to a target character budget, and never produces an empty chunk.
 *
 * This is the chunker of last resort — connectors should prefer the
 * heading-aware or article-aware chunkers when the source format permits.
 */
import type { ChunkingStrategy, SourceDocumentChunk } from '../types.js';
import { estimateTokens } from './heading-aware.js';

export function chunkByParagraph(
  documentId: string,
  text: string,
  opts: { maxChars?: number; minChars?: number } = {},
): SourceDocumentChunk[] {
  const maxChars = opts.maxChars ?? 1_200;
  const minChars = opts.minChars ?? 200;
  const strategy: ChunkingStrategy = 'paragraph';

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (paragraphs.length === 0) return [];

  const merged: string[] = [];
  let buffer = '';
  for (const p of paragraphs) {
    if (buffer.length === 0) {
      buffer = p;
      continue;
    }
    const next = `${buffer}\n\n${p}`;
    if (buffer.length < minChars || next.length <= maxChars) {
      buffer = next;
    } else {
      merged.push(buffer);
      buffer = p;
    }
  }
  if (buffer.length > 0) merged.push(buffer);

  return merged.map((body, index) => ({
    chunkId: `${documentId}#${strategy}-${index}`,
    documentId,
    index,
    text: body,
    tokensEstimate: estimateTokens(body),
    strategy,
  }));
}
