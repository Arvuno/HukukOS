/**
 * Test fixtures for the document-generator package.
 *
 * These fixtures model a fully-populated "dilekçe" (petition) with all 13
 * canonical sections represented, plus a complementary "hukuki araştırma
 * notu" (legal research memo) to cover the second major document shape.
 */
import type { Template } from '@hukukos/templates';
import type { Citation } from '@hukukos/legal-dsl';
import type { RenderContext } from '@hukukos/templates';

const petitionTemplate: Template = {
  template_id: 'tr-test-petition',
  version: '1.0.0',
  jurisdiction: 'TR',
  domain: 'general_civil',
  workflow_type: 'petition',
  target_authority: 'court_of_first_instance',
  tone: 'lawyer_professional',
  title: 'Test Dilekçesi',
  description: 'Snapshot test fixture — generic petition',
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

const petitionContext: RenderContext = {
  fields: {
    ad_soyad: 'Ayşe Yılmaz',
    tckn: '12345678901',
    adres: 'Kızılay Mah. Atatürk Bul. No:1 Çankaya/Ankara',
  },
  facts: [
    { id: 'f-1', kind: 'taraf', summary: 'Davacı Ayşe Yılmaz' },
    { id: 'f-2', kind: 'olay', summary: '14.03.2026 tarihinde sözleşme imzalanmıştır.' },
  ],
  citations: [{ id: 'c-1', kind: 'statute', passage: 'TBK m. 417 — İşçinin sadakat borcu.' }],
};

const petitionCitations: Citation[] = [
  {
    id: 'c-1',
    sourceId: 'src-tbk-417',
    label: 'TBK m. 417',
    quote: 'İşçi, işverene ait makinaları, alet edevatı ve diğer eşya ve teslimata memur edilen malzemeyi kusuru olmaksızın korumak zorundadır.',
    url: 'https://www.mevzuat.gov.tr/mevzuat?mevzuatNo=6098',
  },
];

/** A minimal fully-resolved Template for the legal_research_memo shape. */
const memoTemplate: Template = {
  ...petitionTemplate,
  template_id: 'tr-test-memo',
  workflow_type: 'legal_research_memo',
  title: 'Hukuki Araştırma Notu',
  sections: [
    { key: 'header', title: 'BAŞLIK', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'subject', title: 'ARAŞTIRMA KONUSU', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'facts', title: 'OLAY ÖZETİ', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
    { key: 'legal_basis', title: 'İLGİLİ MEVZUAT', purpose: 'p', required_facts: [], allowed_sources: ['statute', 'precedent'], citation_required: true, generator_instruction: 'g', validation_rules: [] },
    { key: 'claims', title: 'SONUÇ ve GÖRÜŞ', purpose: 'p', required_facts: [], allowed_sources: [], citation_required: false, generator_instruction: 'g', validation_rules: [] },
  ],
};

const memoCitations: Citation[] = [
  {
    id: 'c-m1',
    sourceId: 'src-tbk-11',
    label: 'TBK m. 11',
    quote: 'Sözleşmelerin geçerliliği, kanunda aksi öngörülmedikçe, tarafların irade beyanlarına göre belirlenir.',
    url: 'https://www.mevzuat.gov.tr/mevzuat?mevzuatNo=6098',
  },
  {
    id: 'c-m2',
    sourceId: 'src-yargitay-3hd-2020-5000',
    label: 'Yargıtay 3. HD, 2020/5000 E., 2021/3000 K.',
    quote: 'Tarafların açık iradesi yoksa sözleşmenin içeriği dürüstlük kuralları çerçevesinde yorumlanır.',
  },
];

export const FIXTURES = {
  petition: { template: petitionTemplate, context: petitionContext, citations: petitionCitations, documentType: 'petition' as const },
  memo: { template: memoTemplate, context: petitionContext, citations: memoCitations, documentType: 'legal_research_memo' as const },
};
