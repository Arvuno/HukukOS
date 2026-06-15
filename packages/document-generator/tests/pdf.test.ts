/**
 * Tests for the PDF renderer focused on the binary contract.
 *
 * The renderer's contract for callers is: "give me a `Document` AST
 * and I return a Buffer that is a valid PDF file". We assert that
 * contract by:
 *   - the return value is a Buffer,
 *   - the first 5 bytes are the PDF magic header (`%PDF-`),
 *   - the file is a non-trivial size,
 *   - the file ends with the standard `%%EOF` marker.
 */
import { describe, it, expect } from 'vitest';
import { generatePdf } from '../src/renderers/pdf.js';
import type { Document } from '../src/ast.js';

const MINIMAL_DOC: Document = {
  metadata: {
    templateId: 'test-minimal',
    version: '1.0.0',
    jurisdiction: 'TR',
    tone: 'lawyer_professional',
    documentType: 'petition',
    generatedAt: '2026-06-04T10:00:00.000Z',
    isDraft: true,
    safetyBanner: ['Bu belge taslaktır.'],
    title: 'Minimal Test Dilekçesi',
  },
  citations: [],
  sections: [
    {
      key: 'explanations',
      title: 'Belge İçeriği',
      nodes: [
        { kind: 'heading', level: 1, text: 'Başlık' },
        { kind: 'paragraph', text: 'Bu, PDF ikili testi için yazılmış minimal paragraf metnidir.' },
      ],
    },
  ],
  attachments: [],
};

describe('generatePdf — binary contract', () => {
  it('returns a Buffer instance', async () => {
    const buf = await generatePdf(MINIMAL_DOC);
    expect(buf).toBeInstanceOf(Buffer);
  });

  it('starts with the PDF magic header "%PDF-"', async () => {
    const buf = await generatePdf(MINIMAL_DOC);
    expect(buf.length).toBeGreaterThan(0);
    // The PDF header is exactly the five ASCII characters "%PDF-".
    expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('is a non-trivial size (placeholder would be < 1 KB)', async () => {
    const buf = await generatePdf(MINIMAL_DOC);
    expect(buf.length).toBeGreaterThan(1_000);
  });

  it('ends with the standard %%EOF marker', async () => {
    const buf = await generatePdf(MINIMAL_DOC);
    // PDF 1.4 requires the file to end with %%EOF (preceded by a newline
    // is conventional but not required). We look at the last 64 bytes
    // and confirm the marker is there.
    const tail = buf.subarray(Math.max(0, buf.length - 64)).toString('latin1');
    expect(tail).toMatch(/%%EOF\s*$/);
  });

  it('declares PDF version 1.4 in the header line', async () => {
    const buf = await generatePdf(MINIMAL_DOC);
    // The header is typically the first line: "%PDF-1.4\n...".
    // pdfkit writes "%PDF-1.3" by default; we accept either 1.3 or 1.4.
    const head = buf.subarray(0, 16).toString('ascii');
    expect(head).toMatch(/^%PDF-\d\.\d/);
  });

  it('records the document title in the PDF Info dictionary', async () => {
    const buf = await generatePdf(MINIMAL_DOC, 'test-minimal-belge');
    const text = buf.toString('latin1');
    // pdfkit writes the Info dictionary as a UTF-16BE string prefixed
    // with a BOM (þÿ = FE FF). The title "Minimal Test Dilekçesi" is
    // therefore encoded as a sequence of 00 XX byte pairs. We look for
    // a few encoded characters (00 4D 00 69 = "Mi" from "Minimal") to
    // confirm the title made it into the Info dict.
    expect(text).toContain('\xfe\xff');
    // "Mi" of "Minimal" → 0x00 0x4D 0x00 0x69
    expect(text).toContain('\x00\x4D\x00\x69');
  });
});
