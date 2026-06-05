import type { TemplateT } from '@/lib/api/schemas/template';

export const templateFixtures: TemplateT[] = [
  { id: 't_1', templateId: 'tr-iş-akdi-feshi', version: '1.0.0', title: 'İş akdi feshi dilekçesi', description: 'Genel iş hukuku dilekçe taslağı.', domain: 'is-hukuku', jurisdiction: 'TR', tone: 'lawyer_professional' },
  { id: 't_2', templateId: 'tr-kira-tahliye', version: '1.0.0', title: 'Kira tahliye dilekçesi', description: 'Kira sözleşmesinin feshi sonrası tahliye talepli dilekçe.', domain: 'borclar-hukuku', jurisdiction: 'TR', tone: 'lawyer_professional' },
  { id: 't_3', templateId: 'tr-tuketici-sikayet', version: '1.0.0', title: 'Tüketici şikayeti dilekçesi', description: 'Tüketici hakem heyetine başvuru taslağı.', domain: 'tuketici-hukuku', jurisdiction: 'TR', tone: 'citizen_friendly' },
  { id: 't_4', templateId: 'tr-idari-itiraz', version: '1.0.0', title: 'İdari itiraz dilekçesi', description: 'Vergi veya idari cezalara karşı itiraz taslağı.', domain: 'idare-hukuku', jurisdiction: 'TR', tone: 'lawyer_professional' },
  { id: 't_5', templateId: 'tr-cimer', version: '1.0.0', title: 'CİMER başvurusu', description: 'Cumhurbaşkanlığı İletişim Merkezi başvuru metni.', domain: 'idare-hukuku', jurisdiction: 'TR', tone: 'citizen_friendly' },
];
