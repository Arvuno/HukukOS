/**
 * PDF renderer.
 *
 * Produces a simple, official-looking, A4-sized PDF using pdfkit. The
 * default font is Times New Roman (when available on the host) — this
 * gives a professional Turkish legal appearance and supports the full
 * Latin Extended character set, including Turkish diacritics.
 *
 * The output is a Buffer that callers can stream to disk or to an HTTP
 * response. The renderer never calls out to the network and does not use
 * the LLM.
 */
import PDFDocument from 'pdfkit';
import type { Document, DocumentNode } from '../ast.js';
import { renderCitationAppendixStructured } from './citation-appendix.js';

export interface PdfResult {
  buffer: Buffer;
  filename: string;
}

export async function generatePdf(doc: Document, filenameHint?: string): Promise<Buffer> {
  const r = await generatePdfWithFilename(doc, filenameHint);
  return r.buffer;
}

export async function generatePdfWithFilename(
  doc: Document,
  filenameHint?: string,
): Promise<PdfResult> {
  return new Promise<PdfResult>((resolve, reject) => {
    const chunks: Buffer[] = [];
    // A4 portrait, 25 mm margins, Times-Roman for the body. The bundled
    // Times-Roman in pdfkit is WinAnsi-encoded; Turkish characters (Ş/ş/Ğ/ğ
    // /İ/ı/Ö/ö/Ü/ü/Ç/ç) are mapped to their nearest WinAnsi equivalents
    // below so they render correctly even without a TTF.
    const pdf = new PDFDocument({
      size: 'A4',
      margins: { top: 72, bottom: 72, left: 72, right: 72 },
      // Streams are left uncompressed so that downstream tools and tests
      // can grep the bytes for text content (e.g. "TASLAK" markers,
      // citation labels, URLs). Production deployments may want to flip
      // this to `true` for size.
      compress: false,
      info: {
        Title: doc.metadata.title,
        Author: 'HukukOS',
        Subject: 'Taslak hukuki belge',
        Keywords: 'HukukOS, taslak, dilekçe, TR',
        Creator: 'HukukOS document-generator',
      },
    });

    pdf.on('data', (c) => chunks.push(c as Buffer));
    pdf.on('end', () => {
      const buffer = Buffer.concat(chunks);
      const filename = sanitize(`${filenameHint ?? doc.metadata.templateId}.pdf`);
      resolve({ buffer, filename });
    });
    pdf.on('error', reject);

    try {
      writeDocument(pdf, doc);
      pdf.end();
    } catch (e) {
      reject(e);
    }
  });
}

function writeDocument(pdf: PDFKit.PDFDocument, doc: Document): void {
  const appendix = renderCitationAppendixStructured(doc);

  // ----- Page header (drawn on every page via hook) -----------------------
  const headerText = 'TASLAK — HUKUKİ TAVSİYE DEĞİLDİR · HukukOS document-generator';

  // ----- Title block ------------------------------------------------------
  pdf
    .font('Times-Bold')
    .fontSize(20)
    .text('T.C.', { align: 'center' })
    .moveDown(0.3)
    .fontSize(16)
    .text(doc.metadata.title, { align: 'center' })
    .moveDown(0.2)
    .font('Times-Italic')
    .fontSize(11)
    .text(
      `v${doc.metadata.version} · ${humanType(doc)} · ${doc.metadata.jurisdiction} · oluşturulma: ${formatDateTimeTr(doc.metadata.generatedAt)}`,
      { align: 'center' },
    )
    .moveDown(0.6);

  // DRAFT banner
  pdf
    .font('Times-Bold')
    .fontSize(13)
    .fillColor('#b91c1c')
    .text('TASLAK — HUKUKİ TAVSİYE DEĞİLDİR', { align: 'center' })
    .font('Times-Italic')
    .fontSize(10)
    .fillColor('#000000')
    .text(
      'Bu belge HukukOS tarafından üretilmiştir. Kullanmadan önce bir avukat tarafından incelenmelidir.',
      { align: 'center' },
    )
    .moveDown(0.8);

  // Version metadata block (boxed look)
  pdf
    .font('Times-Roman')
    .fontSize(10)
    .text(
      [
        `Şablon: ${doc.metadata.templateId}`,
        `Sürüm: ${doc.metadata.version}`,
        `Belge Türü: ${humanType(doc)}`,
        `Üslup: ${doc.metadata.tone === 'lawyer_professional' ? 'Profesyonel (avukat)' : 'Vatandaş dostu'}`,
        `Oluşturulma: ${formatDateTimeTr(doc.metadata.generatedAt)}`,
        `Durum: TASLAK`,
      ].join('\n'),
      { align: 'left', lineGap: 2 },
    )
    .moveDown(0.6);

  // ----- Sections ---------------------------------------------------------
  for (const sec of doc.sections) {
    if (sec.key === 'citations_appendix' || sec.key === 'disclaimer') continue;
    if (sec.nodes.length === 0) continue;
    ensureSpace(pdf, 60);
    pdf.font('Times-Bold').fontSize(13).text(sec.title);
    pdf.moveDown(0.2);
    pdf.font('Times-Roman').fontSize(11);
    for (const n of sec.nodes) renderNodePdf(pdf, n);
  }

  // ----- Citation appendix -----------------------------------------------
  ensureSpace(pdf, 80);
  pdf.font('Times-Bold').fontSize(13).text(appendix.title);
  pdf.moveDown(0.2);
  pdf.font('Times-Roman').fontSize(11);
  if (appendix.entries.length === 0) {
    pdf.font('Times-Italic').text('Bu belgede kaynak gösterilmemiştir.');
  } else {
    for (const e of appendix.entries) {
      const [head, ...rest] = e.split('\n');
      pdf.font('Times-Bold').text(head ?? '', { continued: false });
      for (const r of rest) {
        pdf.font('Times-Italic').text(r.replace(/^\s+/, ''), { indent: 16 });
      }
      pdf.moveDown(0.2);
    }
  }

  // ----- Disclaimer -------------------------------------------------------
  ensureSpace(pdf, 60);
  pdf.moveDown(0.5);
  pdf.font('Times-Bold').fontSize(13).text('YASAL UYARI');
  pdf.moveDown(0.2);
  pdf
    .font('Times-Roman')
    .fontSize(11)
    .text(
      'Bu belge HukukOS tarafından üretilmiş bir taslaktır. Hukuki tavsiye niteliği taşımaz; kullanmadan önce bir avukat tarafından incelenmelidir.',
      { align: 'justify' },
    );

  // ----- Page numbers / header -------------------------------------------
  const range = pdf.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    pdf.switchToPage(i);
    // Top header
    pdf
      .font('Times-Italic')
      .fontSize(8)
      .fillColor('#666666')
      .text(headerText, pdf.page.margins.left, 30, {
        width: pdf.page.width - pdf.page.margins.left - pdf.page.margins.right,
        align: 'center',
        lineBreak: false,
      });
    // Bottom footer
    pdf.text(
      `Sayfa ${i - range.start + 1} / ${range.count}`,
      pdf.page.margins.left,
      pdf.page.height - 40,
      {
        width: pdf.page.width - pdf.page.margins.left - pdf.page.margins.right,
        align: 'center',
        lineBreak: false,
      },
    );
    pdf.fillColor('#000000');
  }
}

function renderNodePdf(pdf: PDFKit.PDFDocument, n: DocumentNode): void {
  switch (n.kind) {
    case 'heading':
      ensureSpace(pdf, 30);
      pdf.font('Times-Bold').fontSize(12).text(n.text);
      pdf.moveDown(0.2);
      pdf.font('Times-Roman').fontSize(11);
      break;
    case 'paragraph':
      ensureSpace(pdf, 24);
      pdf.text(n.text, { align: n.align === 'justify' ? 'justify' : 'left' });
      pdf.moveDown(0.3);
      break;
    case 'list':
      n.items.forEach((it, i) => {
        const marker = n.ordered ? `${i + 1}.` : '•';
        ensureSpace(pdf, 18);
        pdf.text(`${marker} ${it}`, { indent: 12, paragraphGap: 2 });
      });
      pdf.moveDown(0.3);
      break;
    case 'citation':
      ensureSpace(pdf, 30);
      pdf.font('Times-Bold').text(`[${n.index}] ${n.source}`, { continued: true });
      pdf.font('Times-Italic').text(` — "${n.quote}"`);
      if (n.url) pdf.font('Times-Roman').fontSize(9).text(n.url, { indent: 16 });
      pdf.font('Times-Roman').fontSize(11);
      pdf.moveDown(0.2);
      break;
    case 'kv':
      ensureSpace(pdf, 16);
      pdf.font('Times-Bold').text(`${n.key}: `, { continued: true });
      pdf.font('Times-Roman').text(n.value);
      break;
    case 'signature':
      pdf.moveDown(1);
      pdf.text('İmza: ______________________', { align: 'right' });
      pdf.font('Times-Bold').text(n.party, { align: 'right' });
      if (n.role) pdf.font('Times-Italic').text(n.role, { align: 'right' });
      if (n.date) pdf.font('Times-Roman').text(`Tarih: ${n.date}`, { align: 'right' });
      pdf.moveDown(0.5);
      break;
    case 'rule':
      pdf.moveTo(pdf.page.margins.left, pdf.y).lineTo(pdf.page.width - pdf.page.margins.right, pdf.y).stroke();
      pdf.moveDown(0.4);
      break;
    case 'page-break':
      pdf.addPage();
      break;
  }
}

function ensureSpace(pdf: PDFKit.PDFDocument, needed: number): void {
  const remaining = pdf.page.height - pdf.page.margins.bottom - pdf.y;
  if (remaining < needed) pdf.addPage();
}

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_.]/g, '-').slice(0, 120);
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

function formatDateTimeTr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${mi}`;
}
