import type { LegalMatterT } from '@/lib/api/schemas/matter';

const dsl = (
  parties: unknown[],
  facts: unknown[] = [],
  summary?: string,
  story?: string,
): Record<string, unknown> => {
  const out: Record<string, unknown> = { parties, facts };
  if (summary !== undefined) out['summary'] = summary;
  out['intake'] = story
    ? [{ story, capturedAt: '2026-06-05T08:00:00.000+03:00' }]
    : [];
  return out;
};

export const matterFixtures: LegalMatterT[] = [
  {
    id: 'mat_01HWIS_AKDI',
    title: 'İş akdi feshi — işe iade talebi',
    jurisdiction: 'TR',
    domain: 'is-hukuku',
    workflowType: 'is-akdi-feshi',
    status: 'in_review',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'Ayşe Kaya', role: 'plaintiff', isOurClient: true, contact: 'ayse@example.com' },
        { id: 'p_2', name: 'Mavi Lojistik A.Ş.', role: 'defendant', isOurClient: false },
      ],
      [
        { key: 'calisma_suresi_yil', value: '4', source: 'kullanici', confidence: 'high' },
        { key: 'fesih_tarihi', value: '2026-04-12', source: 'kullanici', confidence: 'high' },
        { key: 'isveren_ekipman_eksigi', value: 'Yok', confidence: 'medium' },
      ],
      'Haksız fesih iddiası; 4 yıllık çalışan, yazılı bildirim yok, ihbar ödenmemiş.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-21T10:14:00.000+03:00',
    updatedAt: '2026-06-04T17:02:00.000+03:00',
  },
  {
    id: 'mat_01KIRA_TAHLIYE',
    title: 'Kira sözleşmesi tahliye — kiracı itirazı',
    jurisdiction: 'TR',
    domain: 'borclar-hukuku',
    workflowType: 'kira-tahliye',
    status: 'ready_to_file',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'Mehmet Demir', role: 'plaintiff', isOurClient: true },
        { id: 'p_2', name: 'Selin Aydın', role: 'defendant', isOurClient: false },
      ],
      [
        { key: 'sozlesme_bitis', value: '2026-06-30', confidence: 'high' },
        { key: 'kira_odeme_durumu', value: '2 ay gecikme', confidence: 'high' },
      ],
      'İhtarname gönderildi; tahliye talepli dava açılacak.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-12T14:00:00.000+03:00',
    updatedAt: '2026-06-03T09:30:00.000+03:00',
  },
  {
    id: 'mat_01TUKETICI',
    title: 'Tüketici şikayeti — ayıplı mal',
    jurisdiction: 'TR',
    domain: 'tuketici-hukuku',
    workflowType: 'tuketici-sikayeti',
    status: 'draft',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'Zeynep Çelik', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'Beyaz Elektronik Ltd.', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'satin_alma_tarihi', value: '2026-03-15', confidence: 'high' },
        { key: 'ayip_turu', value: 'Ekran çizikleri, ilk açılışta', confidence: 'high' },
      ],
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-06-04T20:00:00.000+03:00',
    updatedAt: '2026-06-05T08:00:00.000+03:00',
  },
  {
    id: 'mat_01IDARI',
    title: 'İdari itiraz — vergi cezası',
    jurisdiction: 'TR',
    domain: 'idare-hukuku',
    workflowType: 'idari-itiraz',
    status: 'filed',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'Anadolu Yazılım A.Ş.', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'Gelir İdaresi Başkanlığı', role: 'respondent', isOurClient: false },
      ],
      [],
      'Vergi mahkemesine dava açıldı; duruşma 2026-09-14.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-04-10T11:00:00.000+03:00',
    updatedAt: '2026-05-22T16:00:00.000+03:00',
  },
];
