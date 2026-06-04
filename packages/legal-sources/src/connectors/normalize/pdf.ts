/**
 * PDF text extraction adapter — placeholder.
 *
 * Real PDF extraction needs a heavy dependency (pdfjs-dist, pdf-parse,
 * MuPDF, …). HukukOS does not commit to a single vendor yet, so this
 * module exposes the interface the rest of the system expects and falls
 * back to two safe behaviours:
 *
 *  1. If the caller passes text that has *already* been extracted by an
 *     upstream tool (e.g. the manual-upload adapter shells out to
 *     `pdftotext`), we treat it as already-normalised text and clean it.
 *  2. Otherwise we return an empty body with a warning so downstream code
 *     can decide whether to skip or surface the error.
 *
 * Replace the implementation when the operator commits to a library.
 */
import type { SourceNormalizeResult } from '../types.js';

export interface PdfExtractionInput {
  /** When the caller has pre-extracted text, pass it here. */
  readonly preExtractedText?: string;
  /** Otherwise the raw PDF body — currently unused beyond a length check. */
  readonly rawPdf?: string;
}

export function normalizePdf(input: PdfExtractionInput | string): SourceNormalizeResult {
  const warnings: string[] = [];
  const text =
    typeof input === 'string'
      ? input
      : input.preExtractedText ?? '';

  if (text.length === 0) {
    warnings.push(
      'PDF extraction is not implemented in this build. Provide preExtractedText via the manual-upload connector, or wire up a real PDF library.',
    );
    return { normalizedText: '', extractedMetadata: { contentType: 'application/pdf' }, warnings };
  }

  // Clean the same way the HTML normaliser does for the cosmetic bits.
  let out = text.replace(/\r/g, '');
  out = out.replace(/[\t\f\v]+/g, ' ');
  out = out.replace(/ {2,}/g, ' ');
  out = out.replace(/\n{3,}/g, '\n\n');
  out = out
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();

  return {
    normalizedText: out,
    extractedMetadata: { contentType: 'application/pdf' },
    warnings,
  };
}
