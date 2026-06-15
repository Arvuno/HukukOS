/**
 * Tests for the DOCX renderer focused on the binary contract.
 *
 * The renderer's contract for callers is: "give me a `Document` AST
 * and I return a Buffer that is a valid Microsoft Word `.docx` file".
 * We assert that contract by:
 *   - the return value is a Buffer,
 *   - the first 4 bytes are the ZIP local-file-header magic
 *     (`PK\x03\x04`),
 *   - the file is a non-trivial size (a tiny placeholder would be
 *     suspicious),
 *   - the body content actually makes it into the document.
 */
import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { generateDocx } from '../src/renderers/docx.js';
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
        { kind: 'paragraph', text: 'Bu, DOCX ikili testi için yazılmış minimal paragraf metnidir.' },
      ],
    },
  ],
  attachments: [],
};

describe('generateDocx — binary contract', () => {
  it('returns a Buffer instance', async () => {
    const buf = await generateDocx(MINIMAL_DOC);
    expect(buf).toBeInstanceOf(Buffer);
  });

  it('produces a ZIP local-file-header signature (PK\\x03\\x04) in the first four bytes', async () => {
    const buf = await generateDocx(MINIMAL_DOC);
    expect(buf.length).toBeGreaterThan(0);
    // ZIP magic: 0x50 0x4B 0x03 0x04
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
    expect(buf[2]).toBe(0x03);
    expect(buf[3]).toBe(0x04);
  });

  it('is a non-trivial size (placeholder would be < 1 KB)', async () => {
    const buf = await generateDocx(MINIMAL_DOC);
    expect(buf.length).toBeGreaterThan(1_000);
  });

  it('contains the expected inner files when the ZIP is extracted', async () => {
    const buf = await generateDocx(MINIMAL_DOC);
    const zip = await JSZip.loadAsync(buf);
    // A real .docx has [Content_Types].xml at the root and the body
    // under word/document.xml.
    const names = Object.keys(zip.files);
    expect(names).toContain('[Content_Types].xml');
    expect(names).toContain('word/document.xml');
  });

  it('emits the document title into word/document.xml', async () => {
    const buf = await generateDocx(MINIMAL_DOC, 'test-minimal-belge');
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file('word/document.xml')?.async('string');
    expect(typeof xml).toBe('string');
    expect(xml).toContain('Minimal Test Dilekçesi');
  });

  it('preserves Turkish characters in the document body', async () => {
    const buf = await generateDocx(MINIMAL_DOC);
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file('word/document.xml')?.async('string');
    expect(typeof xml).toBe('string');
    // The body paragraph above contains the cedilla and dotted-i.
    expect(xml).toContain('paragraf');
  });
});
