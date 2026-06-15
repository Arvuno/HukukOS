/**
 * Markdown renderer.
 *
 * Produces a GitHub-flavoured Markdown version of a Document. The output
 * renders cleanly in any markdown viewer, prints well, and round-trips
 * to the other formats in spirit.
 *
 * Layout:
 *   - Title as H1
 *   - Draft banner as blockquote
 *   - Version metadata as a fenced code block
 *   - Each section as H2 + body
 *   - Citation appendix as H2 + numbered list
 *   - Disclaimer as H2 + body
 */
import type { Document, DocumentNode } from '../ast.js';
import { renderVersionMetadata } from './metadata.js';
import { renderCitationAppendixStructured } from './citation-appendix.js';

export function generateMarkdown(doc: Document): string {
  const out: string[] = [];

  // Title
  out.push('# T.C.');
  out.push('');
  out.push(`> **${doc.metadata.title}** — ${humanType(doc)} (v${doc.metadata.version})`);
  out.push('');

  // Draft banner
  out.push('> ⚠️ **TASLAK — HUKUKİ TAVSİYE DEĞİLDİR**');
  for (const note of doc.metadata.safetyBanner) {
    out.push(`> ${note}`);
  }
  out.push('> Kullanmadan önce bir avukat tarafından incelenmelidir.');
  out.push('');

  // Version metadata
  out.push('## Belge Bilgileri');
  out.push('');
  out.push('```');
  for (const line of renderVersionMetadata(doc).split('\n')) {
    out.push(line);
  }
  out.push('```');
  out.push('');

  // Sections (skip header, citations_appendix, disclaimer — they are
  // rendered above / below with their own titles).
  for (const sec of doc.sections) {
    if (sec.key === 'citations_appendix' || sec.key === 'disclaimer') continue;
    if (sec.nodes.length === 0) continue;
    out.push(`## ${sec.title}`);
    out.push('');
    for (const n of sec.nodes) renderNode(n, out);
    out.push('');
  }

  // Citation appendix
  const appx = renderCitationAppendixStructured(doc);
  out.push(`## ${appx.title}`);
  out.push('');
  if (appx.entries.length === 0) {
    out.push('_(Bu belgede kaynak gösterilmemiştir.)_');
  } else {
    for (const e of appx.entries) {
      // The structured entry contains a newline-separated label + indented quote.
      const [head, ...rest] = e.split('\n');
      out.push(`- ${head}`);
      for (const r of rest) out.push(`  ${r}`);
    }
  }
  out.push('');

  // Disclaimer
  const dis = doc.sections.find((s) => s.key === 'disclaimer');
  if (dis) {
    out.push(`## ${dis.title}`);
    out.push('');
    for (const n of dis.nodes) {
      if (n.kind === 'rule') {
        out.push('---');
        out.push('');
      } else if (n.kind === 'paragraph') {
        out.push(`> ${n.text}`);
        out.push('');
      } else {
        renderNode(n, out);
        out.push('');
      }
    }
  } else {
    out.push('## YASAL UYARI');
    out.push('');
    out.push('> Bu belge taslaktır; hukuki tavsiye yerine geçmez.');
    out.push('');
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

function renderNode(n: DocumentNode, out: string[]): void {
  switch (n.kind) {
    case 'heading': {
      const hashes = '#'.repeat(Math.min(n.level + 1, 6));
      out.push(`${hashes} ${n.text}`);
      out.push('');
      break;
    }
    case 'paragraph':
      out.push(n.text);
      out.push('');
      break;
    case 'list':
      n.items.forEach((it, i) => {
        const marker = n.ordered ? `${i + 1}.` : '-';
        out.push(`${marker} ${it}`);
      });
      out.push('');
      break;
    case 'citation':
      out.push(`- **[${n.index}] ${n.source}** — "${n.quote}"${n.url ? ` ([kaynak](${n.url}))` : ''}`);
      out.push('');
      break;
    case 'kv':
      out.push(`- **${n.key}:** ${n.value}`);
      out.push('');
      break;
    case 'signature':
      out.push('');
      out.push(`*${n.party}${n.role ? ` (${n.role})` : ''}*`);
      out.push('');
      out.push('İmza: ______________________');
      if (n.date) out.push(`Tarih: ${n.date}`);
      out.push('');
      break;
    case 'rule':
      out.push('---');
      out.push('');
      break;
    case 'page-break':
      out.push('');
      out.push('<!-- page break -->');
      out.push('');
      break;
  }
}

function humanType(doc: Document): string {
  switch (doc.metadata.documentType) {
    case 'petition':
      return 'Dilekçe';
    case 'complaint':
      return 'Şikayet Dilekçesi';
    case 'notice':
      return 'İhtarname';
    case 'evidence_checklist':
      return 'Delil Listesi';
    case 'legal_research_memo':
      return 'Hukuki Araştırma Notu';
    case 'precedent_summary':
      return 'İçtihat Özeti';
    case 'lawyer_review_memo':
      return 'Avukat İnceleme Notu';
  }
}
