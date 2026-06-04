/**
 * Legal domains.
 *
 * A `LegalDomain` is a coarse, top-of-funnel classification used to route
 * a matter to the right workflows, templates, and authorities. The set is
 * extensible: callers can register adapter-specific domains under the
 * `other` value with `customDomainCode` populated.
 */
import { z } from 'zod';

export const KNOWN_LEGAL_DOMAINS = [
  'consumer_law',
  'kvkk_data_protection',
  'commercial_electronic_communication',
  'landlord_tenant',
  'labor_law',
  'administrative_complaint',
  'criminal_complaint',
  'banking_complaint',
  'general_petition',
  'family_law',
  'inheritance_law',
  'tax_law',
  'traffic_administrative',
  'intellectual_property',
  'cybercrime',
  'other',
] as const;

export type LegalDomain = (typeof KNOWN_LEGAL_DOMAINS)[number];

export const LegalDomainSchema = z.enum(KNOWN_LEGAL_DOMAINS);

/** Type-guard: is this string a domain known to the DSL at compile-time? */
export function isKnownLegalDomain(value: string): value is LegalDomain {
  return (KNOWN_LEGAL_DOMAINS as readonly string[]).includes(value);
}

/**
 * A keyword → domain map used by the citizen-input normaliser to make a
 * first-pass guess. Adapters can extend this map.
 *
 * Keys are lower-cased substrings; values are the domain they hint at.
 * The mapping is intentionally conservative — false positives are worse
 * than no classification because they steer downstream workflows.
 */
export const TR_DOMAIN_KEYWORDS: ReadonlyArray<readonly [RegExp, LegalDomain]> = [
  [/iys|İYS|izinsiz arama|ticari ileti|spam (sms|arama|mesaj)/i, 'commercial_electronic_communication'],
  [/kvkk|kişisel veri|veri ihlali|aydınlatma metni/i, 'kvkk_data_protection'],
  [/ayıplı (ürün|hizmet)|tüketici|garanti|iade/i, 'consumer_law'],
  [/kira|depozito|tahliye|kiracı|ev sahibi/i, 'landlord_tenant'],
  [/maaş|ücret|kıdem|ihbar|işten çıkar|mobbing/i, 'labor_law'],
  [/banka|kredi kartı|hesap|kart aidatı|dolandırıcılık/i, 'banking_complaint'],
  [/cimer|belediye|kaymakamlık|valilik|kurum şikayet/i, 'administrative_complaint'],
  [/savcılık|suç duyurusu|tehdit|hakaret|dolandırıcılık/i, 'criminal_complaint'],
  [/boşanma|nafaka|velayet|aile mahkemesi/i, 'family_law'],
  [/miras|veraset|tereke|mirasçı/i, 'inheritance_law'],
];
