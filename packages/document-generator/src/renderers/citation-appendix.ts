/**
 * Citation appendix renderer.
 *
 * Renders the full citation list as a numbered, format-agnostic block.
 * Every other renderer delegates to this so the source labels and URLs
 * are formatted identically across the document outputs.
 */
import type { Document, DocumentCitation } from '../ast.js';

export interface RenderedCitationAppendix {
  /** Title for the appendix (e.g. "KAYNAKÇA"). */
  title: string;
  /** One entry per citation, in 1-based order. */
  entries: string[];
}

export function renderCitationAppendix(doc: Document): string {
  const built = build(doc);
  return [built.title, '', ...built.entries].join('\n');
}

export function renderCitationAppendixStructured(doc: Document): RenderedCitationAppendix {
  return build(doc);
}

function build(doc: Document): RenderedCitationAppendix {
  const title = 'KAYNAKÇA';
  const entries = doc.citations.map((c) => formatEntry(c));
  return { title, entries };
}

function formatEntry(c: DocumentCitation): string {
  const label = c.label;
  const urlPart = c.url ? ` — ${c.url}` : '';
  return `${c.index}. ${label}${urlPart}\n      "${truncate(c.quote, 240)}"`;
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1).trimEnd()}…`;
}
