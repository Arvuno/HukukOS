/**
 * Document builder.
 *
 * Pure function: takes a Template + RenderContext + Citations and produces
 * a `Document` AST. No I/O, no LLM, no rendering.
 *
 * The builder maps the template's section keys to the 13 canonical section
 * keys in the AST. Sections that are not represented in the template still
 * appear in the output, in canonical order, with empty content — so every
 * renderer can rely on the section list being complete.
 */
import type { Citation } from '@hukukos/legal-dsl';
import type { RenderContext, Template } from '@hukukos/templates';
import {
  SECTION_ORDER,
  SECTION_TITLES_TR,
  type Document,
  type DocumentAttachment,
  type DocumentCitation,
  type DocumentNode,
  type DocumentSection,
  type DocumentType,
  type SectionKey,
} from './ast.js';

/* ------------------------------------------------------------------------- */
/* Mapping from template section keys to canonical AST section keys.        */
/* ------------------------------------------------------------------------- */

/**
 * Each template section can map to zero or more AST sections. Sections not
 * present in the template are still rendered as empty so the canonical
 * order is preserved.
 */
const TEMPLATE_SECTION_TO_AST: Record<string, SectionKey> = {
  header: 'header',
  addressing_authority: 'authority',
  parties: 'applicant',
  // 'parties' also feeds opposing_party when the matter has more than one party;
  // builder.ts handles that with the explicit sections in the order they
  // appear — see splitParties().
  subject: 'subject',
  facts: 'explanations',
  legal_basis: 'legal_grounds',
  precedents: 'legal_grounds',
  claims: 'requests',
  request: 'requests',
  evidence_list: 'evidence',
  signature_block: 'date_signature',
  attachments: 'attachments',
  custom: 'explanations',
};

export interface BuildOptions {
  template: Template;
  context: RenderContext;
  citations: Citation[];
  documentType: DocumentType;
  /** ISO 8601 timestamp. */
  generatedAt: string;
  /** Optional explicit list of attachments (one per attachment). */
  attachments?: DocumentAttachment[];
  /** Optional explicit signature block. */
  signature?: { party: string; date: string; role?: string };
  /** Filename hint, e.g. "ihtarname-ayse-yilmaz". */
  filenameHint?: string;
}

const DEFAULT_DISCLAIMER =
  'Bu belge HukukOS tarafından üretilmiş bir taslaktır. ' +
  'Hukuki tavsiye niteliği taşımaz; kullanmadan önce bir avukat tarafından incelenmelidir.';

/**
 * Build a complete Document AST from a Template + Context + Citations.
 *
 * The function is deterministic — same input produces the same output.
 */
export function buildDocument(opts: BuildOptions): Document {
  // 1. Index citations by id and assign appendix ordinals in the order they
  //    appear in the input. Ordinals are 1-based.
  const citations: DocumentCitation[] = opts.citations.map((c, i) => ({
    id: c.id,
    sourceId: c.sourceId,
    label: c.label,
    quote: c.quote,
    url: c.url,
    index: i + 1,
  }));
  const citationById = new Map(citations.map((c) => [c.id, c]));

  // 2. Initialise every AST section as empty.
  const sectionBuckets = new Map<SectionKey, DocumentNode[]>();
  for (const key of SECTION_ORDER) sectionBuckets.set(key, []);

  // 3. Walk the template's sections in their declared order, mapping each
  //    into the appropriate AST bucket.
  for (let i = 0; i < opts.template.sections.length; i++) {
    const spec = opts.template.sections[i]!;
    const target = TEMPLATE_SECTION_TO_AST[spec.key] ?? 'explanations';
    const nodes = nodesForTemplateSection(spec.key, spec.title, opts, citations, citationById, i);
    const bucket = sectionBuckets.get(target);
    if (bucket) bucket.push(...nodes);
  }

  // 4. Materialise the sections array in canonical order.
  const sections: DocumentSection[] = SECTION_ORDER.map((key) => ({
    key,
    title: SECTION_TITLES_TR[key],
    nodes: sectionBuckets.get(key) ?? [],
  }));

  // 5. citations_appendix gets the numbered list, in order, even if no
  //    template section asked for citations.
  const appendix = sections.find((s) => s.key === 'citations_appendix')!;
  if (appendix.nodes.length === 0) {
    for (const c of citations) {
      appendix.nodes.push(buildCitationNode(c));
    }
  }

  // 6. disclaimer always carries a non-empty body.
  const disclaimer = sections.find((s) => s.key === 'disclaimer')!;
  if (disclaimer.nodes.length === 0) {
    disclaimer.nodes.push({ kind: 'rule' });
    for (const line of opts.template.safety_notes.length > 0
      ? opts.template.safety_notes
      : [DEFAULT_DISCLAIMER]) {
      disclaimer.nodes.push({ kind: 'paragraph', text: line });
    }
    disclaimer.nodes.push({ kind: 'paragraph', text: DEFAULT_DISCLAIMER });
  }

  // 7. Populate the header section if empty — it must always show the
  //    jurisdiction + document type as a baseline.
  const header = sections.find((s) => s.key === 'header')!;
  if (header.nodes.length === 0) {
    header.nodes.push(
      { kind: 'heading', level: 1, text: 'T.C.' },
      {
        kind: 'paragraph',
        text: `${opts.template.title} (${docTypeLabel(opts.documentType)})`,
        align: 'center',
      },
    );
  }

  // 8. Populate subject with a default if empty.
  const subject = sections.find((s) => s.key === 'subject')!;
  if (subject.nodes.length === 0) {
    subject.nodes.push({
      kind: 'paragraph',
      text: `${docTypeLabel(opts.documentType)} talebine ilişkindir.`,
    });
  }

  // 9. Populate applicant with the first person field, if any.
  const applicant = sections.find((s) => s.key === 'applicant')!;
  if (applicant.nodes.length === 0) {
    const person = opts.context.fields['ad_soyad'];
    if (typeof person === 'string' && person.length > 0) {
      applicant.nodes.push({ kind: 'kv', key: 'Ad Soyad', value: person });
    }
    const tckn = opts.context.fields['tckn'];
    if (typeof tckn === 'string' && tckn.length > 0) {
      applicant.nodes.push({ kind: 'kv', key: 'T.C. Kimlik No', value: tckn });
    }
    const adres = opts.context.fields['adres'];
    if (typeof adres === 'string' && adres.length > 0) {
      applicant.nodes.push({ kind: 'kv', key: 'Adres', value: adres });
    }
  }

  // 10. Populate opposing party from the `karsi_taraf` field, if any.
  const opposing = sections.find((s) => s.key === 'opposing_party')!;
  if (opposing.nodes.length === 0) {
    const karsi = opts.context.fields['karsi_taraf'];
    if (typeof karsi === 'string' && karsi.length > 0) {
      opposing.nodes.push({ kind: 'kv', key: 'Karşı Taraf', value: karsi });
    }
  }

  // 11. Populate the date/signature section.
  const dateSig = sections.find((s) => s.key === 'date_signature')!;
  if (dateSig.nodes.length === 0) {
    if (opts.signature) {
      dateSig.nodes.push({
        kind: 'signature',
        party: opts.signature.party,
        date: opts.signature.date,
        role: opts.signature.role,
      });
    } else {
      const party = (opts.context.fields['ad_soyad'] as string) ?? 'Başvuran';
      const date = formatDateTr(opts.generatedAt);
      dateSig.nodes.push({ kind: 'signature', party, date });
    }
  }

  // 12. attachments
  const attachments: DocumentAttachment[] = opts.attachments ?? [];
  const attachmentsSection = sections.find((s) => s.key === 'attachments')!;
  if (attachments.length > 0 && attachmentsSection.nodes.length === 0) {
    attachmentsSection.nodes.push({
      kind: 'list',
      ordered: true,
      items: attachments.map((a) => a.description),
    });
  }

  // 13. metadata
  const metadata = {
    templateId: opts.template.template_id,
    version: opts.template.version,
    jurisdiction: 'TR' as const,
    tone: opts.template.tone,
    documentType: opts.documentType,
    generatedAt: opts.generatedAt,
    isDraft: true as const,
    safetyBanner: opts.template.safety_notes.length > 0
      ? opts.template.safety_notes
      : [DEFAULT_DISCLAIMER],
    title: opts.template.title,
  };

  return {
    metadata,
    citations,
    sections,
    attachments,
    signature: opts.signature,
  };
}

/* ------------------------------------------------------------------------- */
/* Internal helpers                                                          */
/* ------------------------------------------------------------------------- */

function nodesForTemplateSection(
  templateKey: string,
  templateTitle: string,
  opts: BuildOptions,
  _citations: DocumentCitation[],
  citationById: Map<string, DocumentCitation>,
  ordinal: number,
): DocumentNode[] {
  const out: DocumentNode[] = [];

  // 1. Section sub-heading is omitted when the template section key maps
  //    directly to an AST section that is already titled by SECTION_TITLES_TR.
  //    (The renderer adds the section title itself.)

  // 2. facts → paragraphs of fact summaries
  if (templateKey === 'facts') {
    if (opts.context.facts.length === 0) {
      out.push({ kind: 'paragraph', text: 'Olaylar bilgisi henüz eklenmedi.' });
    } else {
      for (const f of opts.context.facts) {
        out.push({ kind: 'paragraph', text: `• ${f.summary}` });
      }
    }
  }

  // 3. legal_basis → citation nodes for the citations that were declared in
  //    the context for that section. If the template says citation_required
  //    and no citation was supplied, surface a "[KAYNAK EKSİK]" placeholder.
  if (templateKey === 'legal_basis') {
    const spec = opts.template.sections[ordinal]!;
    if (spec.citation_required && opts.context.citations.length === 0) {
      out.push({
        kind: 'paragraph',
        text: '[KAYNAK EKSİK — hukuki dayanak için en az bir kaynak gereklidir]',
      });
    } else {
      for (const c of opts.context.citations) {
        const full = citationById.get(c.id);
        if (full) out.push(buildCitationNode(full));
        else
          out.push({
            kind: 'paragraph',
            text: `• ${c.kind}: ${c.passage}`,
          });
      }
    }
  }

  // 4. claims / request → bullet list of claim strings (from context
  //    fields with a "talep_" prefix, plus the closing courtesy line).
  if (templateKey === 'claims' || templateKey === 'request') {
    const items: string[] = [];
    for (const [k, v] of Object.entries(opts.context.fields)) {
      if (k.startsWith('talep_') && typeof v === 'string' && v.length > 0) {
        items.push(v);
      }
    }
    if (items.length === 0) {
      items.push('Yukarıda belirtilen nedenlerle gereğini saygılarımla arz ederim.');
    } else {
      items.push('Yukarıda belirtilen nedenlerle gereğini saygılarımla arz ederim.');
    }
    out.push({ kind: 'list', ordered: false, items });
  }

  // 5. evidence_list → bullet list of evidence descriptions.
  if (templateKey === 'evidence_list') {
    const items: string[] = [];
    for (const [k, v] of Object.entries(opts.context.fields)) {
      if (k.startsWith('delil_') && typeof v === 'string' && v.length > 0) {
        items.push(v);
      }
    }
    if (items.length === 0) {
      items.push('Henüz delil eklenmedi.');
    }
    out.push({ kind: 'list', ordered: true, items });
  }

  // 6. header → already populated in the canonical-header step. If the
  //    template also declared a header section, leave it as-is (don't
  //    duplicate the canonical content).
  if (templateKey === 'header') {
    // no-op
  }

  // 7. addressing_authority → first authority field, if any.
  if (templateKey === 'addressing_authority') {
    const makam = opts.context.fields['makam'];
    if (typeof makam === 'string' && makam.length > 0) {
      out.push({ kind: 'paragraph', text: makam });
    }
  }

  // 8. parties → applicant + opposing party come from fields.
  if (templateKey === 'parties') {
    const taraf = opts.context.fields['taraflar'];
    if (typeof taraf === 'string' && taraf.length > 0) {
      out.push({ kind: 'paragraph', text: taraf });
    } else {
      const davaci = opts.context.fields['ad_soyad'];
      const davali = opts.context.fields['karsi_taraf'];
      if (typeof davaci === 'string') out.push({ kind: 'kv', key: 'Davacı', value: davaci });
      if (typeof davali === 'string') out.push({ kind: 'kv', key: 'Davacı/Davalı', value: davali });
    }
  }

  // 9. subject → from `konu` field.
  if (templateKey === 'subject') {
    const konu = opts.context.fields['konu'];
    if (typeof konu === 'string' && konu.length > 0) {
      out.push({ kind: 'paragraph', text: konu });
    }
  }

  // 10. precedents → citation nodes too
  if (templateKey === 'precedents') {
    for (const c of opts.context.citations) {
      const full = citationById.get(c.id);
      if (full) out.push(buildCitationNode(full));
    }
  }

  // 11. signature_block → handled by canonical date/signature step.
  if (templateKey === 'signature_block') {
    // no-op
  }

  // 12. attachments → handled by canonical attachments step.
  if (templateKey === 'attachments') {
    // no-op
  }

  // 13. custom → render generic placeholders so the section is not empty.
  if (templateKey === 'custom') {
    out.push({
      kind: 'paragraph',
      text: `Özel bölüm: ${templateTitle}`,
    });
  }

  return out;
}

function buildCitationNode(c: DocumentCitation): DocumentNode {
  return {
    kind: 'citation',
    label: c.label,
    index: c.index,
    source: c.label,
    quote: c.quote,
    url: c.url,
  };
}

function formatDateTr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function docTypeLabel(t: DocumentType): string {
  switch (t) {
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
