import type { CitationGroupT } from '@/lib/api/schemas/citation';

export const citationFixtures: Record<string, CitationGroupT[]> = {
  mat_01HWIS_AKDI: [
    {
      sourceId: 'src_tbk',
      sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
      citations: [
        {
          id: 'cit_1',
          sourceId: 'src_tbk',
          sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
          reference: 'm.417 — Fesih bildirimi',
          excerpt: 'Belirsiz süreli hizmet sözleşmesinin feshinden önce, bildirim süresi kadar beklenir.',
          confidence: 'high',
          url: 'https://www.mevzuat.gov.tr/mevzuat?MevzuatNo=6098',
        },
        {
          id: 'cit_2',
          sourceId: 'src_tbk',
          sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
          reference: 'm.425 — Haksız fesih halinde işverenin ödeyeceği tazminat',
          excerpt: 'İşveren, işçinin hizmet süresine göre belirlenen miktarda tazminat ödemekle yükümlüdür.',
          confidence: 'high',
        },
      ],
    },
    {
      sourceId: 'src_isk',
      sourceTitle: '4857 sayılı İş Kanunu',
      citations: [
        {
          id: 'cit_3',
          sourceId: 'src_isk',
          sourceTitle: '4857 sayılı İş Kanunu',
          reference: 'm.18 — Geçerli fesih sebepleri',
          excerpt: 'İşveren, işçinin yetersizliği veya davranışları nedeniyle fesih yoluna gidemez; usulüne uygun olmalıdır.',
          confidence: 'medium',
        },
      ],
    },
  ],
  mat_01KIRA_TAHLIYE: [
    {
      sourceId: 'src_tbk',
      sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
      citations: [
        {
          id: 'cit_4',
          sourceId: 'src_tbk',
          sourceTitle: '6098 sayılı Türk Borçlar Kanunu',
          reference: 'm.315 — Kira ödeme borcunun ihlali',
          excerpt: 'Kiracı, kira bedelini ödemede temerrüde düşerse, kiraya veren yazılı bildirimle sözleşmeyi feshedebilir.',
          confidence: 'high',
        },
      ],
    },
  ],
  mat_01TUKETICI: [],
  mat_01IDARI: [],
};
