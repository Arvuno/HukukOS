/**
 * HTML renderer.
 *
 * Produces a self-contained, print-friendly HTML5 document. All CSS is
 * inline. No external assets are referenced. The output opens correctly
 * in a browser, prints to A4 with sensible margins, and preserves
 * Turkish characters.
 */
import type { Document, DocumentNode } from '../ast.js';
import { renderVersionMetadata } from './metadata.js';
import { renderCitationAppendixStructured } from './citation-appendix.js';

export function generateHtml(doc: Document): string {
  const title = escape(`${doc.metadata.title} — HukukOS Taslak`);
  const meta = renderVersionMetadata(doc);
  const appendix = renderCitationAppendixStructured(doc);

  const sectionsHtml = doc.sections
    .map((sec) => renderSection(sec))
    .join('\n');

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <meta name="generator" content="HukukOS document-generator">
  <meta name="document-type" content="${doc.metadata.documentType}">
  <meta name="template-id" content="${escape(doc.metadata.templateId)}">
  <meta name="template-version" content="${escape(doc.metadata.version)}">
  <meta name="is-draft" content="true">
  <style>
    :root {
      --color-text: #1a1d2e;
      --color-muted: #555a6a;
      --color-rule: #cdd2dc;
      --color-banner-bg: #fff8e1;
      --color-banner-border: #f59e0b;
      --color-section-bg: #fafbff;
      --font-serif: "Times New Roman", "Liberation Serif", "DejaVu Serif", serif;
      --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      font-family: var(--font-serif);
      color: var(--color-text);
      line-height: 1.55;
      max-width: 820px;
      margin: 0 auto;
      padding: 32px 24px 64px;
      background: #fff;
    }
    .doc-banner {
      background: var(--color-banner-bg);
      border: 2px solid var(--color-banner-border);
      border-radius: 4px;
      padding: 12px 16px;
      margin-bottom: 24px;
      text-align: center;
      font-weight: 700;
    }
    .doc-banner small { display: block; font-weight: 400; margin-top: 4px; color: var(--color-muted); }
    h1 { font-size: 24pt; margin: 0 0 4px; text-align: center; }
    h2 { font-size: 14pt; margin: 28px 0 8px; border-bottom: 1px solid var(--color-rule); padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.04em; }
    h3 { font-size: 12pt; margin: 16px 0 4px; }
    p { margin: 0 0 10px; }
    p.center, .center { text-align: center; }
    p.right, .right { text-align: right; }
    p.justify, .justify { text-align: justify; }
    ul, ol { margin: 0 0 10px; padding-left: 24px; }
    li { margin: 0 0 4px; }
    .meta-block {
      font-family: var(--font-sans);
      font-size: 10pt;
      background: var(--color-section-bg);
      border: 1px solid var(--color-rule);
      border-radius: 4px;
      padding: 12px 16px;
      margin: 0 0 24px;
      color: var(--color-muted);
    }
    .meta-block dt { font-weight: 700; color: var(--color-text); display: inline; }
    .meta-block dd { display: inline; margin: 0 12px 0 4px; }
    .meta-block dl { margin: 0; }
    section { margin: 0 0 12px; }
    .kv { display: grid; grid-template-columns: 180px 1fr; gap: 4px 12px; margin: 0 0 10px; }
    .kv .k { font-weight: 700; }
    .citation { margin: 0 0 8px; padding-left: 28px; text-indent: -28px; }
    .citation .label { font-weight: 700; }
    .citation .quote { font-style: italic; color: #333; }
    .citation a { color: #1d4ed8; word-break: break-all; }
    .signature { margin: 32px 0 0; text-align: right; }
    .signature .party { font-weight: 700; }
    .signature .date, .signature .role { color: var(--color-muted); font-size: 10pt; }
    .appendix { counter-reset: cite; }
    .appendix ol { list-style: decimal; padding-left: 28px; }
    .appendix li { margin-bottom: 8px; }
    hr { border: none; border-top: 1px solid var(--color-rule); margin: 24px 0; }
    @media print {
      body { padding: 0; max-width: none; }
      section { page-break-inside: avoid; }
      .doc-banner { page-break-after: avoid; }
      h2 { page-break-after: avoid; }
    }
  </style>
</head>
<body>
  <div class="doc-banner" role="alert">
    TASLAK — HUKUKİ TAVSİYE DEĞİLDİR
    <small>Bu belge HukukOS tarafından üretilmiştir. Kullanmadan önce bir avukat tarafından incelenmelidir.</small>
  </div>

  <h1>T.C.</h1>
  <p class="center"><em>${escape(doc.metadata.title)}</em></p>

  <div class="meta-block">
    <dl>
      ${meta
        .split('\n')
        .map((line) => {
          const idx = line.indexOf(':');
          if (idx < 0) return `<dd>${escape(line)}</dd>`;
          return `<dt>${escape(line.slice(0, idx))}:</dt><dd>${escape(line.slice(idx + 1).trim())}</dd>`;
        })
        .join('\n      ')}
    </dl>
  </div>

  <main>
    ${sectionsHtml}
  </main>

  <section class="appendix" data-section-key="citations_appendix">
    <h2>${escape(appendix.title)}</h2>
    ${
      appendix.entries.length === 0
        ? '<p><em>Bu belgede kaynak gösterilmemiştir.</em></p>'
        : `<ol>${appendix.entries
            .map((e) => {
              const [head, ...rest] = e.split('\n');
              return `<li>${escape(head ?? '')}${rest.length > 0 ? `<br><span class="quote">${escape(rest.join(' '))}</span>` : ''}</li>`;
            })
            .join('')}</ol>`
    }
  </section>

  <section data-section-key="disclaimer">
    <h2>YASAL UYARI</h2>
    <p>Bu belge HukukOS tarafından üretilmiş bir taslaktır. Hukuki tavsiye niteliği taşımaz; kullanmadan önce bir avukat tarafından incelenmelidir.</p>
  </section>

  <footer style="margin-top: 48px; padding-top: 12px; border-top: 1px solid var(--color-rule); font-size: 9pt; color: var(--color-muted); text-align: center;">
    HukukOS document-generator · şablon ${escape(doc.metadata.templateId)} v${escape(doc.metadata.version)} · oluşturulma ${escape(doc.metadata.generatedAt)}
  </footer>
</body>
</html>
`;
}

function renderSection(sec: Document['sections'][number]): string {
  const inner = sec.nodes.map(renderNode).join('\n');
  return `<section data-section-key="${sec.key}">
  <h2>${escape(sec.title)}</h2>
  ${inner}
</section>`;
}

function renderNode(n: DocumentNode): string {
  switch (n.kind) {
    case 'heading': {
      const level = Math.min(Math.max(n.level + 1, 2), 4);
      return `<h${level}>${escape(n.text)}</h${level}>`;
    }
    case 'paragraph': {
      const cls = n.align && n.align !== 'left' ? ` class="${n.align}"` : '';
      return `<p${cls}>${escape(n.text).replace(/\n/g, '<br>')}</p>`;
    }
    case 'list': {
      const tag = n.ordered ? 'ol' : 'ul';
      return `<${tag}>${n.items.map((i) => `<li>${escape(i)}</li>`).join('')}</${tag}>`;
    }
    case 'citation':
      return `<p class="citation"><span class="label">[${n.index}] ${escape(n.source)}</span> — <span class="quote">"${escape(n.quote)}"</span>${n.url ? ` <a href="${escape(n.url)}">${escape(n.url)}</a>` : ''}</p>`;
    case 'kv':
      return `<div class="kv"><span class="k">${escape(n.key)}:</span><span class="v">${escape(n.value)}</span></div>`;
    case 'signature':
      return `<div class="signature">
  <div class="party">${escape(n.party)}${n.role ? ` <span class="role">(${escape(n.role)})</span>` : ''}</div>
  <div class="date">İmza: ______________________${n.date ? ` &nbsp;·&nbsp; Tarih: ${escape(n.date)}` : ''}</div>
</div>`;
    case 'rule':
      return '<hr>';
    case 'page-break':
      return '<div style="page-break-after: always"></div>';
  }
}

function escape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
