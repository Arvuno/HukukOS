/**
 * Plain text renderer.
 *
 * Produces a UTF-8, monospaced, printable plain-text version of a Document.
 * Turkish characters are preserved (no transliteration). The output is
 * suitable for terminal viewing, archival, and as a "minimum viable"
 * representation of the document.
 *
 * Layout:
 *   - DRAFT banner at the top
 *   - Version metadata block
 *   - Each section: title underline + body
 *   - Citation appendix at the end
 *   - Disclaimer at the very end
 */
import type { Document, DocumentNode } from '../ast.js';
import { renderVersionMetadata } from './metadata.js';
import { renderCitationAppendixStructured } from './citation-appendix.js';

export function generateText(doc: Document): string {
  const lines: string[] = [];

  // Banner
  lines.push('='.repeat(78));
  lines.push(center('TASLAK — HUKUKİ TAVSİYE DEĞİLDİR', 78));
  lines.push(center('Bu belge HukukOS tarafından üretilmiş bir taslaktır.', 78));
  lines.push(center('Kullanmadan önce bir avukat tarafından incelenmelidir.', 78));
  lines.push('='.repeat(78));
  lines.push('');

  // Version metadata
  for (const line of renderVersionMetadata(doc).split('\n')) {
    lines.push(line);
  }
  lines.push('');
  lines.push('-'.repeat(78));

  // Sections
  for (const sec of doc.sections) {
    lines.push('');
    lines.push(sec.title);
    lines.push('='.repeat(sec.title.length));
    if (sec.nodes.length === 0) {
      lines.push('  —');
    } else {
      for (const n of sec.nodes) renderNodeText(n, lines);
    }
  }

  // Citation appendix (always include, even if the section is empty)
  const appendix = renderCitationAppendixStructured(doc);
  lines.push('');
  lines.push('-'.repeat(78));
  lines.push(appendix.title);
  lines.push('='.repeat(appendix.title.length));
  if (appendix.entries.length === 0) {
    lines.push('  (Bu belgede kaynak gösterilmemiştir.)');
  } else {
    for (const e of appendix.entries) {
      for (const ln of e.split('\n')) lines.push(ln);
    }
  }

  // Footer disclaimer
  lines.push('');
  lines.push('-'.repeat(78));
  lines.push('Bu çıktı HukukOS document-generator tarafından üretilmiştir.');
  lines.push('Taslak niteliğindedir; hukuki tavsiye yerine geçmez.');
  lines.push('='.repeat(78));

  // Trim trailing empty lines but keep trailing newline.
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.join('\n') + '\n';
}

function renderNodeText(n: DocumentNode, out: string[]): void {
  switch (n.kind) {
    case 'heading': {
      out.push('');
      const upper = n.text.toUpperCase();
      out.push(upper);
      out.push('-'.repeat(Math.min(upper.length, 78)));
      break;
    }
    case 'paragraph':
      out.push(wrap(n.text, 78));
      out.push('');
      break;
    case 'list':
      if (n.ordered) {
        n.items.forEach((it, i) => out.push(`  ${i + 1}. ${wrapOne(it, 74)}`));
      } else {
        n.items.forEach((it) => out.push(`  • ${wrapOne(it, 74)}`));
      }
      out.push('');
      break;
    case 'citation':
      out.push(`  [${n.index}] ${n.source}: "${truncate(n.quote, 200)}"`);
      if (n.url) out.push(`      ${n.url}`);
      break;
    case 'kv':
      out.push(`  ${n.key.padEnd(20, ' ')}: ${n.value}`);
      break;
    case 'signature':
      out.push('');
      out.push(`  ${n.party}${n.role ? ` (${n.role})` : ''}`);
      out.push(`  İmza: ______________________`);
      if (n.date) out.push(`  Tarih: ${n.date}`);
      out.push('');
      break;
    case 'rule':
      out.push('-'.repeat(78));
      break;
    case 'page-break':
      out.push('\f');
      break;
  }
}

function wrap(s: string, width: number): string {
  const words = s.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    if (line.length + w.length + 1 > width) {
      if (line.length > 0) out.push(line);
      line = w;
    } else {
      line = line.length === 0 ? w : `${line} ${w}`;
    }
  }
  if (line.length > 0) out.push(line);
  return out.join('\n');
}

function wrapOne(s: string, width: number): string {
  if (s.length <= width) return s;
  return `${s.slice(0, width - 1).trimEnd()}…`;
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1).trimEnd()}…`;
}

function center(s: string, width: number): string {
  const pad = Math.max(0, Math.floor((width - s.length) / 2));
  return ' '.repeat(pad) + s;
}
