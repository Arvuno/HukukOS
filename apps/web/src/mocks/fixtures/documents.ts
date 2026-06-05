import type { DocumentT } from '@/lib/api/schemas/document';

const sampleBody = `<article class="prose prose-slate max-w-none">
  <h1>İŞE İADE DAVASI DİLEKÇESİ</h1>
  <p><strong>Sayın … Mahkemesine</strong></p>
  <p>Davacı, davalı işveren bünyesinde <em>4 (dört) yıl</em> süreyle çalışmış olup <strong>12/04/2026</strong> tarihinde yazılı bildirim yapılmaksızın iş akdi feshedilmiştir <a href="#cit_1">[1]</a>.</p>
  <h2>Olaylar</h2>
  <p>Davacı, … <a href="#cit_3">[3]</a></p>
  <h2>Hukuki Sebepler</h2>
  <p>4857 sayılı İş Kanunu m.18 gereğince fesih geçersizdir <a href="#cit_2">[2]</a>.</p>
  <h2>Sonuç ve İstem</h2>
  <p>Yukarıda açıklanan sebeplerle feshin geçersizliğine ve davacının işe iadesine karar verilmesini saygıyla arz ve talep ederiz.</p>
</article>`;

export const documentFixtures: DocumentT[] = [
  {
    id: 'doc_01HWIS_v3',
    matterId: 'mat_01HWIS_AKDI',
    title: 'İşe iade dilekçesi — v3',
    status: 'in_review',
    format: 'html',
    body: sampleBody,
    marginalia: [
      { id: 'm_1', type: 'source', body: 'TBK m.417', anchor: '#cit_1' },
      { id: 'm_2', type: 'source', body: 'İşK m.18', anchor: '#cit_3' },
    ],
    version: 3,
    createdAt: '2026-06-04T17:00:00.000+03:00',
    updatedAt: '2026-06-05T08:00:00.000+03:00',
  },
  {
    id: 'doc_01HWIS_v2',
    matterId: 'mat_01HWIS_AKDI',
    title: 'İşe iade dilekçesi — v2',
    status: 'draft',
    format: 'html',
    body: sampleBody.replace('v3', 'v2'),
    marginalia: [],
    version: 2,
    createdAt: '2026-06-03T15:00:00.000+03:00',
    updatedAt: '2026-06-04T10:00:00.000+03:00',
  },
];
