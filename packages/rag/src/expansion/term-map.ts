/**
 * Hand-curated map of TR legal abbreviations to their canonical
 * expansions and law numbers. Used by `expandQuery` to enrich a
 * user query with the language the official sources actually use.
 *
 * Adding to this map is the only required change when a new
 * abbreviation starts showing up in retrieval misses.
 */
export const TERM_MAP: Record<string, readonly string[]> = {
  KVKK: ['6698 sayılı Kişisel Verilerin Korunması Kanunu', 'Kişisel Verilerin Korunması'],
  IYS: ['İleti Yönetim Sistemi', 'ticari elektronik ileti'],
  TBK: ['6098 sayılı Türk Borçlar Kanunu', 'Türk Borçlar Kanunu'],
  TMK: ['4721 sayılı Türk Medeni Kanunu', 'Türk Medeni Kanunu'],
  BTK: ['Bilgi Teknolojileri ve İletişim Kurumu'],
  KVK: ['Kişisel Verileri Koruma'],
  CIMER: ['Cumhurbaşkanlığı İletişim Merkezi'],
  UYAP: ['Ulusal Yargı Ağı Projesi'],
  AYM: ['Anayasa Mahkemesi'],
  AIHM: ['Avrupa İnsan Hakları Mahkemesi', 'AİHM'],
  RG: ['Resmi Gazete'],
  IAB: ['İnternet Reklamcılığı ve Dijital Pazarlama'],
  ETBSS: ['6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun'],
  SPK: ['Sermaye Piyasası Kurulu'],
  BDDK: ['Bankacılık Düzenleme ve Denetleme Kurumu'],
  RK: ['Rekabet Kurumu'],
  HMK: ['6100 sayılı Hukuk Muhakemeleri Kanunu'],
  CMK: ['5271 sayılı Ceza Muhakemesi Kanunu'],
  TCK: ['5237 sayılı Türk Ceza Kanunu'],
  IYUK: ['2577 sayılı İdari Yargılama Usulü Kanunu'],
  KHK: ['Kanun Hükmünde Kararname'],
};

/**
 * Expand a single abbreviation.
 * Returns the original term first, followed by the expansions.
 * If the term is unknown, returns `[term]` unchanged.
 */
export function expandTerm(term: string): readonly string[] {
  const hit = TERM_MAP[term.toUpperCase()];
  if (!hit) return [term];
  return [term, ...hit];
}
