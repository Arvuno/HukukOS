import { describe, it, expect } from 'vitest';
import { builtInTemplates } from '../src/built-in.js';
import { renderTemplate } from '../src/render.js';
import { buildSections } from '../src/section-builder.js';

const sampleContext = {
  fields: {
    ad_soyad: 'Ayşe Yılmaz',
    tckn: '12345678901',
    adres: 'Kızılay, Ankara',
  },
  facts: [
    { id: 'f1', kind: 'ad_soyad', summary: 'Ayşe Yılmaz' },
    { id: 'f2', kind: 'konu', summary: 'Konu' },
    { id: 'f3', kind: 'metin', summary: 'Detaylı metin' },
  ],
  citations: [{ id: 'c1', kind: 'statute', passage: 'TBK m.417' }],
};

describe('golden snapshots', () => {
  for (const t of builtInTemplates) {
    it(`renders ${t.template_id}@${t.version} deterministically`, () => {
      const plan = buildSections(t, sampleContext);
      const out = renderTemplate(t, sampleContext, plan);
      expect({
        template_id: out.template_id,
        version: out.version,
        is_draft: out.is_draft,
        safety_banner: out.safety_banner,
        metadata: out.metadata,
        block_kinds: out.blocks.map((b) => b.type),
        block_count: out.blocks.length,
      }).toMatchSnapshot();
    });
  }
});
