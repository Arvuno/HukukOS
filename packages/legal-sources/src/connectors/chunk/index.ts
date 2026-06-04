/**
 * Public chunker surface.
 *
 * `chunkText` is the entry point connectors call: it picks the requested
 * strategy and, if that strategy yields nothing, falls back through the
 * other two so the connector never has to write its own fallback chain.
 */
import type { ChunkingStrategy, SourceDocumentChunk } from '../types.js';
import { chunkByHeading } from './heading-aware.js';
import { chunkByArticle } from './article-aware.js';
import { chunkByParagraph } from './paragraph.js';

export { chunkByHeading, chunkByArticle, chunkByParagraph };
export { estimateTokens } from './heading-aware.js';

export function chunkText(
  documentId: string,
  text: string,
  strategy: ChunkingStrategy = 'heading-aware',
): SourceDocumentChunk[] {
  const trimmed = text.trim();
  if (trimmed.length === 0) return [];

  const fallbackOrder: ChunkingStrategy[] =
    strategy === 'heading-aware'
      ? ['heading-aware', 'article-aware', 'paragraph']
      : strategy === 'article-aware'
        ? ['article-aware', 'heading-aware', 'paragraph']
        : ['paragraph', 'heading-aware', 'article-aware'];

  for (const s of fallbackOrder) {
    const chunks = runStrategy(s, documentId, trimmed);
    // A strategy "applies" when it produces at least two chunks or when
    // we're already at the last fallback (so we never return zero chunks
    // for non-empty input).
    if (chunks.length > 1 || s === fallbackOrder[fallbackOrder.length - 1]) {
      return chunks.length > 0 ? chunks : singleChunk(documentId, trimmed, s);
    }
  }
  return singleChunk(documentId, trimmed, strategy);
}

function runStrategy(
  strategy: ChunkingStrategy,
  documentId: string,
  text: string,
): SourceDocumentChunk[] {
  switch (strategy) {
    case 'heading-aware':
      return chunkByHeading(documentId, text);
    case 'article-aware':
      return chunkByArticle(documentId, text);
    case 'paragraph':
      return chunkByParagraph(documentId, text);
  }
}

function singleChunk(
  documentId: string,
  text: string,
  strategy: ChunkingStrategy,
): SourceDocumentChunk[] {
  return [
    {
      chunkId: `${documentId}#${strategy}-0`,
      documentId,
      index: 0,
      text,
      tokensEstimate: Math.ceil(text.length / 4),
      strategy,
    },
  ];
}
