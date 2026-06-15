import { Document, Packer, Paragraph, HeadingLevel, TextRun, AlignmentType, type IRunOptions } from 'docx';
import type { Citation } from '@hukukos/legal-dsl';
import type { RenderedDocument } from '@hukukos/templates';

/**
 * Generate a DOCX Buffer from a rendered template + citation set.
 *
 * The output always carries a "TASLAK / DRAFT" banner at the top. The
 * citations are appended as a "KAYNAKLAR / SOURCES" section. Source-grounded
 * text is mandatory; a document with zero citations is rejected.
 */
export interface DocumentInput {
  rendered: RenderedDocument;
  citations: Citation[];
  /** Filename hint, e.g. "ihtarname-ayse-yilmaz". */
  filenameHint?: string;
  /** Optional resolved quotes for citation slots, in order. */
  slotCitations?: Array<{ label: string; citation: Citation }>;
}

export interface DocumentOutput {
  buffer: Buffer;
  filename: string;
}

const runDefaults: IRunOptions = { font: 'Times New Roman', size: 24 }; // 12pt

export async function generateDocx(input: DocumentInput): Promise<DocumentOutput> {
  if (input.citations.length === 0 && (input.slotCitations?.length ?? 0) === 0) {
    throw new Error('Document must carry at least one source-grounded citation.');
  }

  const children: Paragraph[] = [];

  // 1. Draft banner — always present, always visible.
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ ...runDefaults, bold: true, text: 'TASLAK — HUKUKİ TAVSİYE DEĞİLDİR' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          ...runDefaults,
          italics: true,
          text: 'Bu belge HukukOS tarafından üretilmiş bir taslaktır. Kullanmadan önce bir avukat tarafından incelenmelidir.',
        }),
      ],
    }),
    new Paragraph({ children: [new TextRun({ ...runDefaults, text: '' })] }),
  );

  // 2. Body
  for (const b of input.rendered.blocks) {
    switch (b.type) {
      case 'heading':
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [new TextRun({ ...runDefaults, bold: true, text: b.text ?? '' })],
          }),
        );
        break;
      case 'paragraph':
        children.push(new Paragraph({ children: [new TextRun({ ...runDefaults, text: b.text ?? '' })] }));
        break;
      case 'list':
        for (const item of b.items ?? []) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              children: [new TextRun({ ...runDefaults, text: item })],
            }),
          );
        }
        break;
      case 'citation-slot': {
        const slot = input.slotCitations?.find((s) => s.label === b.citation?.label);
        if (slot) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({ ...runDefaults, bold: true, text: `${slot.label}: ` }),
                new TextRun({ ...runDefaults, italics: true, text: slot.citation.label }),
                new TextRun({ ...runDefaults, text: ` — "${slot.citation.quote}"` }),
              ],
            }),
          );
        } else {
          children.push(
            new Paragraph({
              children: [
                new TextRun({ ...runDefaults, bold: true, text: `${b.citation?.label ?? 'Kaynak'}: ` }),
                new TextRun({
                  ...runDefaults,
                  italics: true,
                  color: 'B91C1C',
                  text: '[KAYNAK BULUNAMADI — taslak tamamlanmamıştır]',
                }),
              ],
            }),
          );
        }
        break;
      }
    }
  }

  // 3. Sources
  children.push(new Paragraph({ children: [new TextRun({ ...runDefaults, text: '' })] }));
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun({ ...runDefaults, bold: true, text: 'KAYNAKLAR' })],
    }),
  );
  for (const c of input.citations) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ ...runDefaults, bold: true, text: `${c.label} — ` }),
          new TextRun({ ...runDefaults, text: c.quote }),
          ...(c.url ? [new TextRun({ ...runDefaults, color: '1D4ED8', text: ` (${c.url})` })] : []),
        ],
      }),
    );
  }

  const doc = new Document({
    creator: 'HukukOS',
    title: input.rendered.template_id,
    description: 'Taslak hukuki belge — HukukOS tarafından üretilmiştir.',
    sections: [{ properties: {}, children }],
  });

  const buffer = await Packer.toBuffer(doc);
  const filename = sanitize(`${input.filenameHint ?? input.rendered.template_id}.docx`);
  return { buffer, filename };
}

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_.]/g, '-').slice(0, 120);
}
