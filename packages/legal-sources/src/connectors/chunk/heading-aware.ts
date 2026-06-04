/**
 * Heading-aware chunker.
 *
 * Splits text on Markdown-style headings (`# `, `## `, …). Headings are
 * the de facto convention because the HTML normaliser emits them in that
 * shape. A chunk carries the nearest preceding heading as its `heading`
 * field so downstream RAG retrieval can show retrieval context.
 *
 * If the text contains no headings at all, the whole body becomes a
 * single chunk — callers should fall back to the article-aware or
 * paragraph chunker in that case.
 */
import type { ChunkingStrategy, SourceDocumentChunk } from '../types.js';

const HEADING_RE = /^(#{1,6})\s+(.+?)\s*$/;

export function chunkByHeading(
  documentId: string,
  text: string,
  opts: { maxChars?: number } = {},
): SourceDocumentChunk[] {
  const maxChars = opts.maxChars ?? 2_000;
  const strategy: ChunkingStrategy = 'heading-aware';

  const lines = text.split('\n');
  const sections: { heading?: string; body: string }[] = [];
  let current: { heading?: string; body: string } = { body: '' };

  for (const line of lines) {
    const m = HEADING_RE.exec(line);
    if (m?.[2]) {
      if (current.body.trim().length > 0 || current.heading) {
        sections.push(current);
      }
      current = { heading: m[2].trim(), body: '' };
    } else {
      current.body += `${line}\n`;
    }
  }
  if (current.body.trim().length > 0 || current.heading) sections.push(current);

  // Sections that exceed the cap get split further on paragraph boundaries.
  const chunks: SourceDocumentChunk[] = [];
  let index = 0;
  for (const sec of sections) {
    const body = sec.body.trim();
    if (body.length === 0) continue;
    const subBodies = body.length <= maxChars ? [body] : splitOnParagraphs(body, maxChars);
    for (const sub of subBodies) {
      chunks.push({
        chunkId: `${documentId}#${strategy}-${index}`,
        documentId,
        index,
        ...(sec.heading !== undefined ? { heading: sec.heading } : {}),
        text: sub,
        tokensEstimate: estimateTokens(sub),
        strategy,
      });
      index += 1;
    }
  }
  return chunks;
}

function splitOnParagraphs(body: string, maxChars: number): string[] {
  const paragraphs = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let buffer = '';
  for (const p of paragraphs) {
    if (buffer.length === 0) {
      buffer = p;
      continue;
    }
    if (buffer.length + 2 + p.length <= maxChars) {
      buffer = `${buffer}\n\n${p}`;
    } else {
      out.push(buffer);
      buffer = p;
    }
  }
  if (buffer.length > 0) out.push(buffer);
  return out;
}

export function estimateTokens(text: string): number {
  // GPT-4-style heuristic: ~4 chars per token for Latin scripts; Turkish
  // is similar enough for budgeting purposes. This is intentionally rough.
  return Math.ceil(text.length / 4);
}
