/**
 * Citation — the rich, retrieval-side projection of a LegalSourceReference
 * or PrecedentReference. The legacy `Citation` interface in
 * `packages/legal-dsl/src/citation.ts` is a strict subset; new code
 * imports THIS Citation from `@hukukos/rag`.
 */
export interface Citation {
  id: string;
  sourceId: string;
  documentId?: string;
  chunkId?: string;
  precedentId?: string;

  /** Short label for inline display, e.g. "TBK m. 11". */
  label: string;
  /** Verbatim quote supporting the claim. NEVER paraphrased. */
  quote: string;

  canonicalUrl?: string;
  officialIdentifier?: string;
  court?: string;
  chamber?: string;
  /** ISO 8601 publication / decision date. */
  date?: string;

  /** Carry-through from the row that produced this citation. */
  authorityScore: number;
  freshnessScore: number;
  /** Rendered reference, e.g. "TBMM · Kanun No. 6098 · m. 11 · RG 04.02.2011". */
  fullReference: string;
}
