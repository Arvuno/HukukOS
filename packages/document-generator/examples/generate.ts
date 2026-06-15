/**
 * Example output generator. Run with:
 *
 *   pnpm tsx examples/generate.ts
 *
 * Writes one .txt / .md / .html / .docx / .pdf file per supported document
 * type to ./examples/out. Use these as live fixtures and as a manual
 * reference for the renderer output.
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  buildDocument,
  generateText,
  generateMarkdown,
  generateHtml,
  generateDocx,
  generatePdf,
  type DocumentType,
} from '../src/index.js';
import type { Template } from '@hukukos/templates';
import type { Citation } from '@hukukos/legal-dsl';

interface Example {
  documentType: DocumentType;
  templateId: string;
  filenameHint: string;
  title: string;
  fields: Record<string, string>;
  citations: Citation[];
  facts: Array<{ id: string; kind: string; summary: string }>;
  contextCitations: Array<{ id: string; kind: string; passage: string }>;
}

const baseTemplate: Template = {
  template_id: 'tr-example',
  version: '1.0.0',
  jurisdiction: 'TR',
  domain: 'general_civil',
  workflow_type: 'petition',
  target_authority: 'court_of_first_instance',
  tone: 'lawyer_professional',
  title: 'Örnek Belge',
  description: 'Generated example',
  required_fields: [
    { name: 'ad_soyad', type: 'person', hint: 'Ad Soyad' },
    { name: 'tckn', type: 'string', hint: 'TCKN' },
    { name: 'adres', type: 'address', hint: 'Adres' },
  ],
  optional_fields: [],
  sections: [
    { key: 'header', title: 'BAŞLIK', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'addressing_authority', title: 'HITAP', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'parties', title: 'TARAFLAR', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'subject', title: 'KONU', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'facts', title: 'OLAYLAR', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'legal_basis', title: 'HUKUKİ DAYANAKLAR', purpose: 'p', required_facts: [], allowed_sources: ['statute'], citation_required: true, generator_instruction: 'g', validation_rules: [] },
    { key: 'claims', title: 'TALEPLER', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'evidence_list', title: 'DELİLLER', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'attachments', title: 'EKLER', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'signature_block', title: 'İMZA', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
  ],
  safety_notes: ['Bu belge taslaktır; avukat incelemesi zorunludur.'],
  output_format_rules: { paper: 'A4', margins_mm: { top: 25, right: 25, bottom: 25, left: 25 }, font_family: 'Times New Roman', font_size_pt: 12 },
  tone_notes: [],
};

const EXAMPLES: Example[] = [
  {
    documentType: 'petition',
    templateId: 'tr-example-petition',
    filenameHint: 'ornek-dilekce',
    title: 'Örnek Dilekçe',
    fields: {
      ad_soyad: 'Ayşe Yılmaz',
      tckn: '12345678901',
      adres: 'Kızılay Mah. Atatürk Bul. No:1 Çankaya/Ankara',
      konu: 'Sözleşmenin feshi talebi hakkında',
      talep_1: 'Sözleşmenin feshine karar verilmesini',
      delil_1: 'İş sözleşmesi (1 nüsha)',
    },
    facts: [
      { id: 'f-1', kind: 'taraf', summary: 'Davacı: Ayşe Yılmaz' },
      { id: 'f-2', kind: 'olay', summary: '14.03.2026 tarihinde taraflar arasında iş sözleşmesi imzalanmıştır.' },
    ],
    contextCitations: [{ id: 'c-1', kind: 'statute', passage: 'TBK m. 417' }],
    citations: [
      {
        id: 'c-1',
        sourceId: 'src-tbk-417',
        label: 'TBK m. 417',
        quote: 'İşçi, işverene ait makinaları, alet edevatı ve diğer eşya ve teslimata memur edilen malzemeyi kusuru olmaksızın korumak zorundadır.',
        url: 'https://www.mevzuat.gov.tr/mevzuat?mevzuatNo=6098',
      },
    ],
  },
  {
    documentType: 'complaint',
    templateId: 'tr-example-complaint',
    filenameHint: 'ornek-sikayet',
    title: 'Örnek Şikayet Dilekçesi',
    fields: { ad_soyad: 'Mehmet Demir', tckn: '98765432109', adres: 'Bahçelievler, İstanbul', konu: 'Hizmet ayıpları nedeniyle şikâyet' },
    facts: [{ id: 'f-1', kind: 'olay', summary: 'Müşteriye ayıplı ürün teslim edilmiştir.' }],
    contextCitations: [{ id: 'c-1', kind: 'statute', passage: 'TKHK m. 11' }],
    citations: [
      { id: 'c-1', sourceId: 'src-tkhk-11', label: 'TKHK m. 11', quote: 'Tüketici, ayıplı malı, seçimlik haklarından birini kullanarak imalâtçıya veya satıcıya karşı ileri sürebilir.' },
    ],
  },
  {
    documentType: 'notice',
    templateId: 'tr-example-notice',
    filenameHint: 'ornek-ihtarname',
    title: 'Örnek İhtarname',
    fields: { ad_soyad: 'Ali Kaya', tckn: '11122233344', adres: 'Konak, İzmir', konu: 'Ödemenin yapılması ihtarı' },
    facts: [{ id: 'f-1', kind: 'olay', summary: 'Borçlu, vadesi geçmiş borcunu ödememiştir.' }],
    contextCitations: [],
    citations: [],
  },
  {
    documentType: 'evidence_checklist',
    templateId: 'tr-example-evidence',
    filenameHint: 'ornek-delil-listesi',
    title: 'Örnek Delil Listesi',
    fields: { ad_soyad: 'Zeynep Şahin', tckn: '55566677788', adres: 'Beşiktaş, İstanbul', konu: 'İş davası delil listesi' },
    facts: [],
    contextCitations: [],
    citations: [],
  },
  {
    documentType: 'legal_research_memo',
    templateId: 'tr-example-memo',
    filenameHint: 'ornek-arastirma-notu',
    title: 'Örnek Hukuki Araştırma Notu',
    fields: { ad_soyad: 'Hukuk Bürosu', tckn: '-', adres: 'Çankaya, Ankara', konu: 'TBK m. 417 kapsamında araştırma' },
    facts: [{ id: 'f-1', kind: 'olay', summary: 'İşçinin sadakat borcu kapsamı.' }],
    contextCitations: [{ id: 'c-1', kind: 'statute', passage: 'TBK m. 11' }, { id: 'c-2', kind: 'precedent', passage: 'Yargıtay kararı' }],
    citations: [
      { id: 'c-1', sourceId: 'src-tbk-11', label: 'TBK m. 11', quote: 'Sözleşmelerin geçerliliği, kanunda aksi öngörülmedikçe, tarafların irade beyanlarına göre belirlenir.' },
      { id: 'c-2', sourceId: 'src-yg-3hd', label: 'Yargıtay 3. HD, 2020/5000 E.', quote: 'Tarafların açık iradesi yoksa sözleşmenin içeriği dürüstlük kuralları çerçevesinde yorumlanır.' },
    ],
  },
  {
    documentType: 'precedent_summary',
    templateId: 'tr-example-precedent',
    filenameHint: 'ornek-ictihat-ozeti',
    title: 'Örnek İçtihat Özeti',
    fields: { ad_soyad: 'Araştırmacı', tckn: '-', adres: '-', konu: 'İçtihat özetleri' },
    facts: [],
    contextCitations: [],
    citations: [],
  },
  {
    documentType: 'lawyer_review_memo',
    templateId: 'tr-example-review',
    filenameHint: 'ornek-avukat-inceleme-notu',
    title: 'Örnek Avukat İnceleme Notu',
    fields: { ad_soyad: 'Av. G. Öztürk', tckn: '-', adres: 'Avukatlık Bürosu', konu: 'Müvekkil talebi üzerine inceleme' },
    facts: [],
    contextCitations: [],
    citations: [],
  },
];

async function main() {
  const outDir = new URL('./out/', import.meta.url);
  await mkdir(outDir, { recursive: true });

  for (const ex of EXAMPLES) {
    const template: Template = { ...baseTemplate, template_id: ex.templateId, title: ex.title };
    const doc = buildDocument({
      template,
      context: { fields: ex.fields, facts: ex.facts, citations: ex.contextCitations },
      citations: ex.citations,
      documentType: ex.documentType,
      generatedAt: '2026-06-04T10:00:00.000Z',
      filenameHint: ex.filenameHint,
    });
    const prefix = ex.documentType;
    await writeFile(new URL(`./${prefix}.txt`, outDir), generateText(doc), 'utf-8');
    await writeFile(new URL(`./${prefix}.md`, outDir), generateMarkdown(doc), 'utf-8');
    await writeFile(new URL(`./${prefix}.html`, outDir), generateHtml(doc), 'utf-8');
    await writeFile(new URL(`./${prefix}.docx`, outDir), await generateDocx(doc, ex.filenameHint));
    await writeFile(new URL(`./${prefix}.pdf`, outDir), await generatePdf(doc, ex.filenameHint));
    // eslint-disable-next-line no-console
    console.info(`✓ ${ex.documentType}`);
  }
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});
