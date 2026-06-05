import type { MatterT } from '@/lib/api/schemas/matter';

export const matterFixtures: MatterT[] = [
  {
    id: 'mat_01HWIS_AKDI',
    title: 'İş akdi feshi — işe iade talebi',
    status: 'in_review',
    workflowType: 'is-akdi-feshi',
    domain: 'is-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-05-21T10:14:00.000+03:00',
    updatedAt: '2026-06-04T17:02:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Ayşe Kaya', role: 'plaintiff', isOurClient: true, contact: 'ayse@example.com' },
      { id: 'p_2', name: 'Mavi Lojistik A.Ş.', role: 'defendant', isOurClient: false },
    ],
    facts: [
      { key: 'calisma_suresi_yil', value: '4', source: 'kullanici', confidence: 'high' },
      { key: 'fesih_tarihi', value: '2026-04-12', source: 'kullanici', confidence: 'high' },
      { key: 'isveren_ekipman_eksigi', value: 'Yok', confidence: 'medium' },
    ],
    summary: 'Haksız fesih iddiası; 4 yıllık çalışan, yazılı bildirim yok, ihbar ödenmemiş.',
  },
  {
    id: 'mat_01KIRA_TAHLIYE',
    title: 'Kira sözleşmesi tahliye — kiracı itirazı',
    status: 'ready_to_file',
    workflowType: 'kira-tahliye',
    domain: 'borclar-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-05-12T14:00:00.000+03:00',
    updatedAt: '2026-06-03T09:30:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Mehmet Demir', role: 'plaintiff', isOurClient: true },
      { id: 'p_2', name: 'Selin Aydın', role: 'defendant', isOurClient: false },
    ],
    facts: [
      { key: 'sozlesme_bitis', value: '2026-06-30', confidence: 'high' },
      { key: 'kira_odeme_durumu', value: '2 ay gecikme', confidence: 'high' },
    ],
    summary: 'İhtarname gönderildi; tahliye talepli dava açılacak.',
  },
  {
    id: 'mat_01TUKETICI',
    title: 'Tüketici şikayeti — ayıplı mal',
    status: 'draft',
    workflowType: 'tuketici-sikayeti',
    domain: 'tuketici-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-06-04T20:00:00.000+03:00',
    updatedAt: '2026-06-05T08:00:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Zeynep Çelik', role: 'applicant', isOurClient: true },
      { id: 'p_2', name: 'Beyaz Elektronik Ltd.', role: 'respondent', isOurClient: false },
    ],
    facts: [
      { key: 'satin_alma_tarihi', value: '2026-03-15', confidence: 'high' },
      { key: 'ayip_turu', value: 'Ekran çizikleri, ilk açılışta', confidence: 'high' },
    ],
  },
  {
    id: 'mat_01IDARI',
    title: 'İdari itiraz — vergi cezası',
    status: 'filed',
    workflowType: 'idari-itiraz',
    domain: 'idare-hukuku',
    jurisdiction: 'TR',
    createdAt: '2026-04-10T11:00:00.000+03:00',
    updatedAt: '2026-05-22T16:00:00.000+03:00',
    parties: [
      { id: 'p_1', name: 'Anadolu Yazılım A.Ş.', role: 'applicant', isOurClient: true },
      { id: 'p_2', name: 'Gelir İdaresi Başkanlığı', role: 'respondent', isOurClient: false },
    ],
    facts: [],
    summary: 'Vergi mahkemesine dava açıldı; duruşma 2026-09-14.',
  },
];
