import type { Template } from './template.js';

/**
 * Built-in templates shipped with HukukOS.
 *
 * Templates are real legal documents in skeletal form. They are NEVER final
 * output — they must be filled in, source-grounded, and reviewed.
 */
export const builtInTemplates: Template[] = [
  {
    id: 'tr-dilekce-genel',
    title: 'Genel Dilekçe',
    domain: 'diger',
    language: 'tr',
    description: 'Mahkeme veya kurumlara sunulacak genel amaçlı dilekçe iskeleti.',
    placeholders: [
      { name: 'kurum', description: 'Dilekçenin sunulacağı kurum adı' },
      { name: 'konu', description: 'Dilekçenin konusu' },
      { name: 'tarih', description: 'Dilekçe tarihi' },
      { name: 'ad_soyad', description: 'Başvurucunun adı ve soyadı' },
      { name: 'adres', description: 'Başvurucunun adresi' },
      { name: 'metin', description: 'Dilekçenin gövde metni' },
    ],
    body: [
      { type: 'heading', text: '{{kurum}}' },
      { type: 'paragraph', text: 'Konu: {{konu}}' },
      { type: 'paragraph', text: 'Tarih: {{tarih}}' },
      { type: 'paragraph', text: 'Sayın ilgililer,' },
      { type: 'paragraph', text: '{{metin}}' },
      { type: 'paragraph', text: 'Saygılarımla,' },
      { type: 'paragraph', text: '{{ad_soyad}}' },
      { type: 'paragraph', text: '{{adres}}' },
    ],
    sourceRefs: [],
    isDraft: true,
  },
  {
    id: 'tr-ihtarname-genel',
    title: 'Genel İhtarname',
    domain: 'borclar_hukuku',
    language: 'tr',
    description: 'Karşı tarafa yasal ihtarname göndermek için iskelet.',
    placeholders: [
      { name: 'karsi_taraf', description: 'İhtarname gönderilecek kişi veya kurum' },
      { name: 'konu', description: 'İhtarname konusu' },
      { name: 'talep', description: 'Somut talep' },
      { name: 'sure', description: 'Verilen süre (gün)' },
      { name: 'gonderen', description: 'İhtarnameyi gönderen kişi veya kurum' },
    ],
    body: [
      { type: 'heading', text: 'İHTARNAME' },
      { type: 'paragraph', text: 'Sayın {{karsi_taraf}},' },
      { type: 'paragraph', text: 'Konu: {{konu}}' },
      { type: 'paragraph', text: '{{talep}}' },
      {
        type: 'paragraph',
        text: 'Yukarıda belirtilen talebin yerine getirilmesi için {{sure}} gün süre tanınmıştır. Sürenin bitiminde yasal yollara başvurulacaktır.',
      },
      { type: 'citation-slot', label: 'Hukuki Dayanak', query: 'ihtarname hukuki dayanak borçlar' },
      { type: 'paragraph', text: 'Saygılarımızla,' },
      { type: 'paragraph', text: '{{gonderen}}' },
    ],
    sourceRefs: ['TBK'],
    isDraft: true,
  },
];
