/**
 * SHA-256 checksum of a normalised document body.
 *
 * The checksum is the single source of truth for "did this document
 * change?" — the registry diffs the new checksum against the value stored
 * in `SourceSyncState.documentChecksums`. We hash the *normalised* text,
 * not the raw body, so cosmetic whitespace or trailing-newline drift in
 * the upstream HTML/PDF does not look like a content update.
 */
import { createHash } from 'node:crypto';

export function computeSha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Convenience: was the document with id `documentId` different last time
 * we synced? Returns `true` if we have never seen it before OR if the
 * stored checksum differs from the freshly-computed one.
 */
export function hasDocumentChanged(
  documentId: string,
  freshChecksum: string,
  previousChecksums: Readonly<Record<string, string>>,
): boolean {
  const previous = previousChecksums[documentId];
  if (previous === undefined) return true;
  return previous !== freshChecksum;
}
