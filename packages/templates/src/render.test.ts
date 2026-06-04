import { describe, it, expect } from 'vitest';
import { renderTemplate } from './render.js';
import { builtInTemplates } from './built-in.js';

describe('renderTemplate', () => {
  it('fills placeholders and marks draft', () => {
    const tpl = builtInTemplates.find((t) => t.id === 'tr-dilekce-genel')!;
    const out = renderTemplate(tpl, {
      kurum: 'Ankara 1. İdare Mahkemesi',
      konu: 'İptal davası',
      tarih: '01.06.2026',
      ad_soyad: 'Ayşe Yılmaz',
      adres: 'Kızılay, Ankara',
      metin: 'Talep ediyorum.',
    });
    expect(out.isDraft).toBe(true);
    expect(out.blocks[0]?.text).toContain('Ankara 1. İdare Mahkemesi');
    expect(out.blocks.find((b) => b.citation)).toBeUndefined();
  });

  it('throws when a required placeholder is missing', () => {
    const tpl = builtInTemplates.find((t) => t.id === 'tr-dilekce-genel')!;
    expect(() => renderTemplate(tpl, {})).toThrow(/Missing/);
  });
});
