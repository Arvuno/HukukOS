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
  {
    id: 'mat_demo_iys',
    title: 'İYS ret sonrası banka spam aramaları',
    jurisdiction: 'TR',
    domain: 'ticari-iletisim',
    workflowType: 'btk_iys_complaint',
    status: 'in_review',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'Ayşe Yılmaz', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'X Bankası A.Ş.', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'iys_ret_tarihi', value: '2026-03-12', confidence: 'high' },
        { key: 'arama_sikligi', value: 'Günde 5-6 arama', confidence: 'high' },
      ],
      'İYS ret kaydına rağmen banka tarafından süren ticari aramalar.',
      'İYS ret sonrası spam aramalar devam ediyor.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-06-01T09:30:00.000+03:00',
    updatedAt: '2026-06-12T10:45:00.000+03:00',
  },
  {
    id: 'mat_demo_defect',
    title: 'Ayıplı telefon için tüketici başvurusu',
    jurisdiction: 'TR',
    domain: 'tuketici-hukuku',
    workflowType: 'consumer_arbitration_application',
    status: 'ready_to_file',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'C.D.', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'Y Elektronik Tic. A.Ş.', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'urun_bedeli', value: '35.000 TL', confidence: 'high' },
        { key: 'servis_raporu', value: 'Kullanıcı hatası', confidence: 'medium' },
      ],
      'Garanti süresi içinde bozulan telefon için bedel iadesi / değişim talebi.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-15T11:00:00.000+03:00',
    updatedAt: '2026-06-10T14:00:00.000+03:00',
  },
  {
    id: 'mat_demo_deposit',
    title: 'Depozito iadesi için noter ihtarı',
    jurisdiction: 'TR',
    domain: 'kira-hukuku',
    workflowType: 'rental_dispute_notice',
    status: 'draft',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'B.K.', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'M.Ö.', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'depozito', value: '60.000 TL', confidence: 'high' },
        { key: 'cikis_tarihi', value: '2026-03-01', confidence: 'high' },
      ],
      'Çıkış sonrası iade edilmeyen depozito için ihtar hazırlığı.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-02T08:00:00.000+03:00',
    updatedAt: '2026-06-09T09:20:00.000+03:00',
  },
  {
    id: 'mat_demo_salary',
    title: 'Ödenmeyen maaş için arabuluculuk ön başvurusu',
    jurisdiction: 'TR',
    domain: 'is-hukuku',
    workflowType: 'employment_complaint',
    status: 'intake_in_progress',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'D.E.', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'Z İnşaat Ltd. Şti.', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'odenmeyen_aylar', value: 'Şubat-Mart 2026', confidence: 'high' },
        { key: 'fazla_mesai', value: 'Haftada 12+ saat', confidence: 'medium' },
      ],
      'Maaş, fazla mesai ve kıdem tazminatı için ön hazırlık dosyası.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-20T13:00:00.000+03:00',
    updatedAt: '2026-06-13T11:00:00.000+03:00',
  },
  {
    id: 'mat_demo_cimer',
    title: 'Belediye aydınlatması için CİMER şikâyeti',
    jurisdiction: 'TR',
    domain: 'idare-hukuku',
    workflowType: 'cimer_complaint',
    status: 'ready_to_file',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'E.F.', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'Çankaya Belediyesi', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'ariza_suresi', value: '3 ay', confidence: 'high' },
        { key: 'basvuru_sayisi', value: '5 telefon + 2 form', confidence: 'high' },
      ],
      'Kamu hizmet kusuru ve yanıtsız başvurular için CİMER metni.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-25T15:00:00.000+03:00',
    updatedAt: '2026-06-11T16:10:00.000+03:00',
  },
  {
    id: 'mat_demo_kvkk',
    title: 'KVKK veri silme başvurusu',
    jurisdiction: 'TR',
    domain: 'kvkk',
    workflowType: 'kvkk_application',
    status: 'in_review',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'G.H.', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'SepetHızlı Elektronik Tic. A.Ş.', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'ilk_basvuru', value: '2026-04-10', confidence: 'high' },
        { key: 'yanitsizlik', value: '30+ gün', confidence: 'high' },
      ],
      'Yanıtsız veri silme talebi ve devam eden pazarlama iletileri.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-28T09:00:00.000+03:00',
    updatedAt: '2026-06-12T13:40:00.000+03:00',
  },
  {
    id: 'mat_demo_admin',
    title: 'Öğrenci ulaşım kartı reddine idari itiraz',
    jurisdiction: 'TR',
    domain: 'idare-hukuku',
    workflowType: 'administrative_objection',
    status: 'draft',
    structuredDslJson: dsl(
      [
        { id: 'p_1', name: 'İ.K.', role: 'applicant', isOurClient: true },
        { id: 'p_2', name: 'EGO Genel Müdürlüğü', role: 'respondent', isOurClient: false },
      ],
      [
        { key: 'ret_tarihi', value: '2026-05-20', confidence: 'high' },
        { key: 'ogrenci_belgesi', value: 'Mevcut', confidence: 'high' },
      ],
      'Gerekçesiz idari ret işlemine karşı süresi içinde itiraz dosyası.',
    ),
    dslSchemaVersion: '1.0',
    createdAt: '2026-05-30T10:00:00.000+03:00',
    updatedAt: '2026-06-14T09:15:00.000+03:00',
  },
];
