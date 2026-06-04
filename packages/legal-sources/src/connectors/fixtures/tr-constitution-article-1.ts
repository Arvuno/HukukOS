/**
 * Verbatim fixture: Article 1 of the Constitution of the Republic of Türkiye.
 *
 * Public legal text. Used by tests and the local-fixture connector to
 * provide a guaranteed offline document. Keep the text byte-exact —
 * checksum tests assume stability.
 */
export const TR_CONSTITUTION_ARTICLE_1 = {
  externalId: 'tc-anayasa-madde-1',
  title: 'Türkiye Cumhuriyeti Anayasası — Madde 1 (Devletin şekli)',
  publishedAt: '1982-11-07',
  url: 'https://www.mevzuat.gov.tr/MevzuatMetin/1.5.2709.pdf',
  body:
    '# Türkiye Cumhuriyeti Anayasası\n\n' +
    '## BİRİNCİ KISIM — Genel Esaslar\n\n' +
    'MADDE 1 — Devletin şekli\n\n' +
    'Türkiye Devleti bir Cumhuriyettir.\n',
  metadata: {
    statuteNumber: '2709',
    articleNumber: '1',
    authority: 'TBMM',
    subjectTags: ['anayasa', 'devletin-sekli'],
  },
} as const;
