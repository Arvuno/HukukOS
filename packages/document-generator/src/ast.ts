/**
 * Document AST — the structured representation of a legal document
 * that every renderer in this package consumes.
 *
 * The AST is intentionally format-agnostic. It is built from a Template
 * + RenderContext + Citations by `builder.ts` and then handed to one of
 * the format renderers (text, markdown, html, docx, pdf). Renderers MUST
 * NOT call the LLM or invent content — they only walk the AST.
 *
 * Sections are ordered, typed, and trace back to the inputs. The 13
 * canonical sections cover everything that the platform emits:
 * header, authority, applicant, opposing party, subject, explanations,
 * legal grounds, evidence, requests, attachments, date/signature,
 * citations appendix, and disclaimer.
 */
import { z } from 'zod';

export const KNOWN_DOCUMENT_TYPES = [
  'petition',
  'complaint',
  'notice',
  'evidence_checklist',
  'legal_research_memo',
  'precedent_summary',
  'lawyer_review_memo',
] as const;
export const DocumentTypeSchema = z.enum(KNOWN_DOCUMENT_TYPES);
export type DocumentType = (typeof KNOWN_DOCUMENT_TYPES)[number];

export const KNOWN_SECTION_KEYS = [
  'header',
  'authority',
  'applicant',
  'opposing_party',
  'subject',
  'explanations',
  'legal_grounds',
  'evidence',
  'requests',
  'attachments',
  'date_signature',
  'citations_appendix',
  'disclaimer',
] as const;
export const SectionKeySchema = z.enum(KNOWN_SECTION_KEYS);
export type SectionKey = (typeof KNOWN_SECTION_KEYS)[number];

/** Display order for the 13 canonical sections. */
export const SECTION_ORDER: readonly SectionKey[] = KNOWN_SECTION_KEYS;

/** The seven supported output formats. */
export const KNOWN_OUTPUT_FORMATS = [
  'plain_text',
  'markdown',
  'html',
  'docx',
  'pdf',
] as const;
export const OutputFormatSchema = z.enum(KNOWN_OUTPUT_FORMATS);
export type OutputFormat = (typeof KNOWN_OUTPUT_FORMATS)[number];

/**
 * Discriminated union of all node kinds that may appear in a section.
 * Renderers walk this list to produce their format. Adding a new node
 * kind requires updating every renderer — that is intentional.
 */
export type DocumentNode =
  | HeadingNode
  | ParagraphNode
  | ListNode
  | CitationNode
  | KeyValueNode
  | SignatureNode
  | RuleNode
  | PageBreakNode;

export interface HeadingNode {
  kind: 'heading';
  level: 1 | 2 | 3;
  text: string;
}

export interface ParagraphNode {
  kind: 'paragraph';
  /** Plain text. Newlines are paragraph breaks, never inline. */
  text: string;
  align?: 'left' | 'center' | 'right' | 'justify';
}

export interface ListNode {
  kind: 'list';
  ordered: boolean;
  items: string[];
}

export interface CitationNode {
  kind: 'citation';
  /** Reference label shown in body, e.g. "[1]" or "TBK m. 417". */
  label: string;
  /** 1-based ordinal in the citation appendix. */
  index: number;
  /** Short source label, e.g. "TBK m. 11". */
  source: string;
  /** Verbatim quote supporting the claim. */
  quote: string;
  url?: string;
}

export interface KeyValueNode {
  kind: 'kv';
  key: string;
  value: string;
}

export interface SignatureNode {
  kind: 'signature';
  party: string;
  /** Pre-formatted date string, e.g. "04.06.2026". */
  date?: string;
  /** Optional role/title line printed under the name. */
  role?: string;
}

export interface RuleNode {
  kind: 'rule';
}

export interface PageBreakNode {
  kind: 'page-break';
}

/** A named section of the document. */
export interface DocumentSection {
  key: SectionKey;
  /** Localised display title. */
  title: string;
  /** Ordered list of nodes inside the section. */
  nodes: DocumentNode[];
}

/** A citation that appears in the citation appendix. */
export interface DocumentCitation {
  id: string;
  sourceId: string;
  label: string;
  quote: string;
  url?: string;
  /** 1-based ordinal in the citation appendix. */
  index: number;
}

/** A user-supplied attachment description (no binary payload here). */
export interface DocumentAttachment {
  ordinal: number;
  description: string;
}

export interface DocumentMetadata {
  templateId: string;
  version: string;
  jurisdiction: 'TR';
  tone: 'citizen_friendly' | 'lawyer_professional';
  documentType: DocumentType;
  /** ISO 8601 timestamp of when the document was materialised. */
  generatedAt: string;
  isDraft: true;
  /** Lines printed on every page, in order. */
  safetyBanner: string[];
  /** Human-readable title used in DOCX core props / PDF metadata. */
  title: string;
}

/** The full Document — input to every renderer. */
export interface Document {
  metadata: DocumentMetadata;
  citations: DocumentCitation[];
  sections: DocumentSection[];
  attachments: DocumentAttachment[];
  signature?: {
    party: string;
    date: string;
    role?: string;
  };
}

/* ------------------------------------------------------------------------- */
/* Zod schemas (for runtime validation at builder/test boundaries).         */
/* ------------------------------------------------------------------------- */

export const DocumentNodeSchema: z.ZodType<DocumentNode> = z.lazy(() =>
  z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('heading'),
      level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      text: z.string().min(1),
    }),
    z.object({
      kind: z.literal('paragraph'),
      text: z.string(),
      align: z.enum(['left', 'center', 'right', 'justify']).optional(),
    }),
    z.object({
      kind: z.literal('list'),
      ordered: z.boolean(),
      items: z.array(z.string()),
    }),
    z.object({
      kind: z.literal('citation'),
      label: z.string().min(1),
      index: z.number().int().positive(),
      source: z.string().min(1),
      quote: z.string().min(1),
      url: z.string().url().optional(),
    }),
    z.object({ kind: z.literal('kv'), key: z.string().min(1), value: z.string() }),
    z.object({
      kind: z.literal('signature'),
      party: z.string().min(1),
      date: z.string().optional(),
      role: z.string().optional(),
    }),
    z.object({ kind: z.literal('rule') }),
    z.object({ kind: z.literal('page-break') }),
  ]),
);

export const DocumentSectionSchema = z.object({
  key: SectionKeySchema,
  title: z.string().min(1),
  nodes: z.array(DocumentNodeSchema),
});

export const DocumentCitationSchema = z.object({
  id: z.string().min(1),
  sourceId: z.string().min(1),
  label: z.string().min(1),
  quote: z.string().min(1),
  url: z.string().url().optional(),
  index: z.number().int().positive(),
});

export const DocumentAttachmentSchema = z.object({
  ordinal: z.number().int().positive(),
  description: z.string().min(1),
});

export const DocumentMetadataSchema = z.object({
  templateId: z.string().min(1),
  version: z.string().min(1),
  jurisdiction: z.literal('TR'),
  tone: z.enum(['citizen_friendly', 'lawyer_professional']),
  documentType: DocumentTypeSchema,
  generatedAt: z.string().datetime(),
  isDraft: z.literal(true),
  safetyBanner: z.array(z.string().min(1)),
  title: z.string().min(1),
});

export const DocumentSchema = z.object({
  metadata: DocumentMetadataSchema,
  citations: z.array(DocumentCitationSchema),
  sections: z.array(DocumentSectionSchema),
  attachments: z.array(DocumentAttachmentSchema),
  signature: z
    .object({
      party: z.string().min(1),
      date: z.string().min(1),
      role: z.string().optional(),
    })
    .optional(),
});

/**
 * Localised, print-friendly title for a section key.
 * These titles appear in every renderer — keep them short, professional,
 * and consistent with Turkish legal practice.
 */
export const SECTION_TITLES_TR: Record<SectionKey, string> = {
  header: 'BAŞLIK',
  authority: 'HITAP / YETKİLİ MAKAM',
  applicant: 'BAŞVURAN',
  opposing_party: 'KARŞI TARAF',
  subject: 'KONU',
  explanations: 'OLAYLAR ve AÇIKLAMALAR',
  legal_grounds: 'HUKUKİ DAYANAKLAR',
  evidence: 'DELİLLER',
  requests: 'TALEPLER',
  attachments: 'EKLER',
  date_signature: 'TARİH ve İMZA',
  citations_appendix: 'KAYNAKÇA',
  disclaimer: 'YASAL UYARI',
};
