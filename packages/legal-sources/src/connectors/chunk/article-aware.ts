/**
 * Article-aware chunker.
 *
 * Turkish legal texts mark articles with `Madde N` (article N) — sometimes
 * uppercase (`MADDE N`), sometimes followed by an em-dash, sometimes
 * followed by a parenthesised title. This chunker captures one article
 * per chunk so a retrieved citation always points at the right article.
 *
 * For court decisions the same chunker recognises common section markers
 * (`GEREKÇE`, `HÜKÜM`, `KARAR`, `İLK İNCELEME`) so a citation can land
 * inside the reasoning section instead of slicing it across chunks.
 */
import type { ChunkingStrategy, SourceDocumentChunk } from '../types.js';
import { estimateTokens } from './heading-aware.js';

const ARTICLE_RE =
  /^(?:\s*)((?:MADDE|Madde)\s+(\d+(?:\/[A-Za-zÇĞİÖŞÜçğıöşü]+)?)(?:\s*[-–—])?(?:\s*\(([^)]+)\))?)/m;

const DECISION_SECTION_RE =
  /^(GEREKÇE|HÜKÜM|KARAR|İLK İNCELEME|ESASIN İNCELENMESİ|SONUÇ|MUHALEFET ŞERHİ)\b/m;

interface Segment {
  heading?: string;
  body: string;
}

export function chunkByArticle(documentId: string, text: string): SourceDocumentChunk[] {
  const strategy: ChunkingStrategy = 'article-aware';

  // Build a unified split-points list across article markers AND decision
  // sections, then slice between markers.
  const markers: { pos: number; heading: string }[] = [];
  for (const re of [ARTICLE_RE, DECISION_SECTION_RE]) {
    const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    let m: RegExpExecArray | null;
    while ((m = global.exec(text)) !== null) {
      const heading = (m[1] ?? m[0] ?? '').trim();
      if (heading.length > 0) markers.push({ pos: m.index, heading });
    }
  }
  markers.sort((a, b) => a.pos - b.pos);

  if (markers.length === 0) {
    // No markers — emit a single chunk so the caller can decide whether
    // to fall back to a different strategy.
    const body = text.trim();
    if (body.length === 0) return [];
    return [
      {
        chunkId: `${documentId}#${strategy}-0`,
        documentId,
        index: 0,
        text: body,
        tokensEstimate: estimateTokens(body),
        strategy,
      },
    ];
  }

  // Any text before the first marker becomes a preamble chunk so we never
  // drop content silently.
  const segments: Segment[] = [];
  if (markers[0] && markers[0].pos > 0) {
    const preamble = text.slice(0, markers[0].pos).trim();
    if (preamble.length > 0) segments.push({ body: preamble });
  }
  for (let i = 0; i < markers.length; i++) {
    const start = markers[i];
    if (!start) continue;
    const end = markers[i + 1]?.pos ?? text.length;
    const body = text.slice(start.pos, end).trim();
    if (body.length === 0) continue;
    segments.push({ heading: start.heading, body });
  }

  return segments.map((s, index) => ({
    chunkId: `${documentId}#${strategy}-${index}`,
    documentId,
    index,
    ...(s.heading !== undefined ? { heading: s.heading } : {}),
    text: s.body,
    tokensEstimate: estimateTokens(s.body),
    strategy,
  }));
}
