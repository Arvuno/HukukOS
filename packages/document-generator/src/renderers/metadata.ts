/**
 * Version metadata renderer.
 *
 * Produces a short, format-agnostic version-metadata block. Every other
 * renderer embeds this block (the on-page shape varies per format). The
 * output is plain text, suitable for embedding in HTML, Markdown, PDF or
 * DOCX footers.
 */
import type { Document } from '../ast.js';

export interface RenderedVersionMetadata {
  /** The metadata as a single short string. */
  text: string;
  /** Key/value pairs for renderers that want to format it themselves. */
  fields: Array<{ key: string; value: string }>;
}

export function renderVersionMetadata(doc: Document): string {
  return build(doc).text;
}

export function renderVersionMetadataStructured(doc: Document): RenderedVersionMetadata {
  return build(doc);
}

function build(doc: Document): RenderedVersionMetadata {
  const m = doc.metadata;
  const fields: Array<{ key: string; value: string }> = [
    { key: 'Şablon', value: m.templateId },
    { key: 'Sürüm', value: m.version },
    { key: 'Yargı Birimi', value: m.jurisdiction },
    { key: 'Belge Türü', value: humanDocType(m.documentType) },
    { key: 'Üslup', value: m.tone === 'lawyer_professional' ? 'Profesyonel (avukat)' : 'Vatandaş dostu' },
    { key: 'Oluşturulma', value: formatDateTimeTr(m.generatedAt) },
    { key: 'Durum', value: 'TASLAK — HUKUKİ TAVSİYE DEĞİLDİR' },
  ];
  const text = fields.map((f) => `${f.key}: ${f.value}`).join('\n');
  return { text, fields };
}

function humanDocType(t: Document['metadata']['documentType']): string {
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

function formatDateTimeTr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${mi}`;
}
