/**
 * HTML normaliser.
 *
 * Converts a raw HTML body into clean plain text plus best-effort
 * structural metadata. Deliberately tiny — no jsdom, no cheerio. Real
 * production extraction lives in connector-specific normalisers; this
 * default is good enough for fixtures, static gov pages, and dev work.
 *
 * Output guarantees:
 *  - scripts, styles, and template fragments stripped,
 *  - block-level tags rendered as paragraph breaks,
 *  - headings preserved as Markdown-style `#`/`##` lines so the
 *    heading-aware chunker can recover structure downstream,
 *  - HTML entities decoded for the common Turkish characters,
 *  - whitespace collapsed but paragraph breaks preserved.
 */
import type { SourceNormalizeResult } from '../types.js';

const STRIP_TAGS = /<(script|style|noscript|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi;
const BLOCK_TAGS = /<(p|div|section|article|li|tr|td|th|br|hr|figure|figcaption|nav|aside|header|footer|main|details|summary)\b[^>]*>/gi;
const CLOSE_BLOCK_TAGS = /<\/(p|div|section|article|li|tr|td|th|figure|figcaption|nav|aside|header|footer|main|details|summary)>/gi;
const HEADINGS = /<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi;
const ANY_TAG = /<[^>]+>/g;

/** Minimal entity decoder. Extend cautiously — bigger maps invite bugs. */
const ENTITY_MAP: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&shy;': '',
  '&ndash;': '–',
  '&mdash;': '—',
  '&hellip;': '…',
  '&laquo;': '«',
  '&raquo;': '»',
  '&Ccedil;': 'Ç',
  '&ccedil;': 'ç',
  '&Ouml;': 'Ö',
  '&ouml;': 'ö',
  '&Uuml;': 'Ü',
  '&uuml;': 'ü',
  '&Auml;': 'Ä',
  '&auml;': 'ä',
  '&Eacute;': 'É',
  '&eacute;': 'é',
  '&Scedil;': 'Ş',
  '&scedil;': 'ş',
  '&Gbreve;': 'Ğ',
  '&gbreve;': 'ğ',
  '&Idot;': 'İ',
  '&idot;': 'i',
};

function decodeEntities(input: string): string {
  let out = input.replace(/&[A-Za-z]+;|&#\d+;/g, (m) => {
    const named = ENTITY_MAP[m];
    if (named !== undefined) return named;
    const numericMatch = /^&#(\d+);$/.exec(m);
    if (numericMatch?.[1]) {
      const code = Number(numericMatch[1]);
      if (Number.isFinite(code)) return String.fromCodePoint(code);
    }
    return m;
  });
  // Hex numeric refs.
  out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
    String.fromCodePoint(parseInt(hex, 16)),
  );
  return out;
}

export function normalizeHtml(rawHtml: string): SourceNormalizeResult {
  const warnings: string[] = [];
  if (rawHtml.length === 0) {
    warnings.push('Empty HTML body.');
    return { normalizedText: '', extractedMetadata: {}, warnings };
  }

  let working = rawHtml;

  // 1. Capture the first <title>.
  const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(working);
  const recoveredTitle = titleMatch?.[1]?.trim();

  // 2. Strip script/style/template blocks first.
  working = working.replace(STRIP_TAGS, '');

  // 3. Render headings as Markdown so the heading-aware chunker can read
  //    them back. Mapping: h1 → "# ", h2 → "## ", etc.
  working = working.replace(HEADINGS, (_, tag: string, body: string) => {
    const level = Math.max(1, Math.min(6, parseInt(tag.slice(1), 10) || 1));
    const inner = body.replace(ANY_TAG, '').trim();
    return `\n${'#'.repeat(level)} ${inner}\n`;
  });

  // 4. Block-level tags → paragraph break.
  working = working.replace(BLOCK_TAGS, '\n');
  working = working.replace(CLOSE_BLOCK_TAGS, '\n');

  // 5. Strip everything else.
  working = working.replace(ANY_TAG, '');

  // 6. Decode entities.
  working = decodeEntities(working);

  // 7. Collapse whitespace: tabs/CR → space, but keep paragraph breaks.
  working = working.replace(/\r/g, '');
  working = working.replace(/[\t\f\v]+/g, ' ');
  working = working.replace(/ {2,}/g, ' ');
  // Three+ newlines → two.
  working = working.replace(/\n{3,}/g, '\n\n');
  // Trim trailing spaces on each line.
  working = working
    .split('\n')
    .map((line) => line.trim())
    .join('\n');
  working = working.trim();

  return {
    normalizedText: working,
    extractedMetadata: recoveredTitle ? { extras: { htmlTitle: recoveredTitle } } : {},
    warnings,
  };
}
