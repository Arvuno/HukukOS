/**
 * DOCX renderer.
 *
 * Produces a Microsoft Word-compatible .docx file from a `Document` AST.
 * The output is editable in Word, LibreOffice, and Google Docs; Turkish
 * characters are preserved via the docx library's Unicode handling.
 *
 * The renderer follows the same overall layout as the HTML/PDF outputs:
 *   - DRAFT banner at the top (centered, bold)
 *   - Title and version metadata
 *   - One section per AST section, in canonical order
 *   - Citation appendix as a numbered list
 *   - Disclaimer at the end
 */
import { Document as DocxDocument, Packer, Paragraph, HeadingLevel, TextRun, AlignmentType } from 'docx';
import type { Document, DocumentNode } from '../ast.js';

export interface DocxResult {
  buffer: Buffer;
  filename: string;
}

export async function generateDocx(doc: Document, filenameHint?: string): Promise<Buffer> {
  const result = await generateDocxWithFilename(doc, filenameHint);
  return result.buffer;
}

export async function generateDocxWithFilename(
  doc: Document,
  filenameHint?: string,
): Promise<DocxResult> {
  const children: Paragraph[] = [];

  // 1. Draft banner
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      children: [
        new TextRun({ font: 'Times New Roman', size: 32, bold: true, text: 'TASLAK — HUKUKİ TAVSİYE DEĞİLDİR' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          font: 'Times New Roman',
          size: 22,
          italics: true,
          text: 'Bu belge HukukOS tarafından üretilmiş bir taslaktır. Kullanmadan önce bir avukat tarafından incelenmelidir.',
        }),
      ],
    }),
    spacer(),
  );

  // 2. Title
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ font: 'Times New Roman', size: 28, bold: true, text: doc.metadata.title }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          font: 'Times New Roman',
          size: 20,
          italics: true,
          text: `v${doc.metadata.version} · ${humanType(doc)} · ${doc.metadata.jurisdiction}`,
        }),
      ],
    }),
    spacer(),
  );

  // 3. Version metadata
  const metaLines: string[] = [
    `Şablon: ${doc.metadata.templateId}`,
    `Sürüm: ${doc.metadata.version}`,
    `Yargı Birimi: ${doc.metadata.jurisdiction}`,
    `Belge Türü: ${humanType(doc)}`,
    `Üslup: ${doc.metadata.tone === 'lawyer_professional' ? 'Profesyonel (avukat)' : 'Vatandaş dostu'}`,
    `Oluşturulma: ${formatDateTimeTr(doc.metadata.generatedAt)}`,
    `Durum: TASLAK`,
  ];
  for (const line of metaLines) {
    children.push(
      new Paragraph({
        children: [new TextRun({ font: 'Times New Roman', size: 20, text: line })],
      }),
    );
  }
  children.push(spacer());

  // 4. Sections
  for (const sec of doc.sections) {
    if (sec.key === 'citations_appendix' || sec.key === 'disclaimer') continue;
    if (sec.nodes.length === 0) continue;
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        children: [
          new TextRun({ font: 'Times New Roman', size: 26, bold: true, text: sec.title }),
        ],
      }),
    );
    for (const n of sec.nodes) renderNodeDocx(n, children);
    children.push(spacer());
  }

  // 5. Citation appendix
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [
        new TextRun({ font: 'Times New Roman', size: 26, bold: true, text: 'KAYNAKÇA' }),
      ],
    }),
  );
  if (doc.citations.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ font: 'Times New Roman', size: 22, italics: true, text: 'Bu belgede kaynak gösterilmemiştir.' }),
        ],
      }),
    );
  } else {
    for (const c of doc.citations) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ font: 'Times New Roman', size: 22, bold: true, text: `${c.index}. ${c.label}` }),
          ],
        }),
        new Paragraph({
          children: [new TextRun({ font: 'Times New Roman', size: 22, italics: true, text: `"${c.quote}"` })],
        }),
        ...(c.url
          ? [
              new Paragraph({
                children: [
                  new TextRun({ font: 'Times New Roman', size: 20, color: '1D4ED8', text: c.url }),
                ],
              }),
            ]
          : []),
      );
    }
  }
  children.push(spacer());

  // 6. Disclaimer
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [
        new TextRun({ font: 'Times New Roman', size: 26, bold: true, text: 'YASAL UYARI' }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          font: 'Times New Roman',
          size: 22,
          text: 'Bu belge HukukOS tarafından üretilmiş bir taslaktır. Hukuki tavsiye niteliği taşımaz; kullanmadan önce bir avukat tarafından incelenmelidir.',
        }),
      ],
    }),
  );

  const docx = new DocxDocument({
    creator: 'HukukOS',
    title: doc.metadata.title,
    description: 'Taslak hukuki belge — HukukOS tarafından üretilmiştir.',
    sections: [{ properties: {}, children }],
  });

  const buffer = await Packer.toBuffer(docx);
  const filename = sanitize(`${filenameHint ?? doc.metadata.templateId}.docx`);
  return { buffer, filename };
}

function renderNodeDocx(n: DocumentNode, out: Paragraph[]): void {
  switch (n.kind) {
    case 'heading':
      out.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          children: [new TextRun({ font: 'Times New Roman', size: 24, bold: true, text: n.text })],
        }),
      );
      break;
    case 'paragraph':
      out.push(
        new Paragraph({
          alignment:
            n.align === 'center'
              ? AlignmentType.CENTER
              : n.align === 'right'
                ? AlignmentType.RIGHT
                : n.align === 'justify'
                  ? AlignmentType.JUSTIFIED
                  : undefined,
          children: [new TextRun({ font: 'Times New Roman', size: 24, text: n.text })],
        }),
      );
      break;
    case 'list':
      n.items.forEach((item) => {
        out.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ font: 'Times New Roman', size: 24, text: item })],
          }),
        );
      });
      break;
    case 'citation':
      out.push(
        new Paragraph({
          children: [
            new TextRun({ font: 'Times New Roman', size: 22, bold: true, text: `[${n.index}] ${n.source} ` }),
            new TextRun({ font: 'Times New Roman', size: 22, italics: true, text: `"${n.quote}"` }),
            ...(n.url ? [new TextRun({ font: 'Times New Roman', size: 20, color: '1D4ED8', text: ` ${n.url}` })] : []),
          ],
        }),
      );
      break;
    case 'kv':
      out.push(
        new Paragraph({
          children: [
            new TextRun({ font: 'Times New Roman', size: 22, bold: true, text: `${n.key}: ` }),
            new TextRun({ font: 'Times New Roman', size: 22, text: n.value }),
          ],
        }),
      );
      break;
    case 'signature':
      out.push(
        new Paragraph({ children: [new TextRun({ text: '' })] }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ font: 'Times New Roman', size: 24, bold: true, text: n.party })],
        }),
      );
      if (n.role) {
        out.push(
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ font: 'Times New Roman', size: 22, italics: true, text: n.role })],
          }),
        );
      }
      if (n.date) {
        out.push(
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ font: 'Times New Roman', size: 22, text: `Tarih: ${n.date}` })],
          }),
        );
      }
      out.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [new TextRun({ font: 'Times New Roman', size: 22, text: 'İmza: ______________________' })],
        }),
      );
      break;
    case 'rule':
      out.push(new Paragraph({ children: [new TextRun({ text: '—' + '—'.repeat(40) })] }));
      break;
    case 'page-break':
      out.push(new Paragraph({ children: [new TextRun({ break: 1, text: '' })] }));
      break;
  }
}

function spacer(): Paragraph {
  return new Paragraph({ children: [new TextRun({ text: '' })] });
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
