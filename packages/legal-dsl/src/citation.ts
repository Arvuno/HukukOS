/**
 * A citation is a typed link from a generated artifact to a retrieved source.
 * Every citation MUST be backed by a real LegalPassage that was returned by
 * the legal-sources layer — generated text may never invent citations.
 */
export interface Citation {
  id: string;
  sourceId: string;
  /** Short label for inline display, e.g. "TBK m. 11". */
  label: string;
  /** Verbatim quote supporting the claim. */
  quote: string;
  url?: string;
}
