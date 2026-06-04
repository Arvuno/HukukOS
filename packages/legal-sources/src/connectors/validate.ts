/**
 * Default validator for `SourceDocument`s.
 *
 * Connectors may override `validateDocument()` for source-specific rules
 * (e.g. "every Yargıtay decision must carry an Esas No"). The default
 * validator enforces the bare-minimum invariants the rest of the system
 * relies on:
 *
 *  - non-empty normalised text,
 *  - non-empty title,
 *  - checksum matches the normalised text,
 *  - at least one chunk,
 *  - all chunks reference the parent document id.
 */
import { computeSha256 } from './checksum.js';
import type {
  DocumentValidationIssue,
  DocumentValidationResult,
  SourceDocument,
} from './types.js';

export function validateDocument(doc: SourceDocument): DocumentValidationResult {
  const issues: DocumentValidationIssue[] = [];

  if (doc.normalizedText.trim().length === 0) {
    issues.push({
      severity: 'error',
      code: 'EMPTY_NORMALIZED_TEXT',
      message: 'Normalised text is empty.',
    });
  }
  if (doc.title.trim().length === 0) {
    issues.push({ severity: 'error', code: 'EMPTY_TITLE', message: 'Document title is empty.' });
  }
  if (doc.chunks.length === 0) {
    issues.push({ severity: 'error', code: 'NO_CHUNKS', message: 'Document produced zero chunks.' });
  }
  for (const c of doc.chunks) {
    if (c.documentId !== doc.documentId) {
      issues.push({
        severity: 'error',
        code: 'CHUNK_DOCUMENT_MISMATCH',
        message: `Chunk ${c.chunkId} references document "${c.documentId}" but parent is "${doc.documentId}".`,
      });
    }
    if (c.text.trim().length === 0) {
      issues.push({
        severity: 'warning',
        code: 'EMPTY_CHUNK',
        message: `Chunk ${c.chunkId} is empty.`,
      });
    }
  }
  const recomputed = computeSha256(doc.normalizedText);
  if (recomputed !== doc.checksum) {
    issues.push({
      severity: 'error',
      code: 'CHECKSUM_MISMATCH',
      message: `Stored checksum does not match SHA-256 of normalised text (stored=${doc.checksum.slice(0, 8)}…, recomputed=${recomputed.slice(0, 8)}…).`,
    });
  }

  return {
    valid: issues.every((i) => i.severity !== 'error'),
    issues,
  };
}
