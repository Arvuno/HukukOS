/**
 * Turkey legal source configurations.
 *
 * Each entry is a `SourceInfo` describing how HukukOS would talk to that
 * source. **None of these connectors is wired to perform real scraping
 * out of the box.** They serve three purposes:
 *
 *   1. The registry exposes them so dashboards and CLI lists know which
 *      sources HukukOS *intends* to support.
 *   2. Every entry carries an explicit terms / robots / rate-limit notice
 *      that operators must read before enabling automated fetch.
 *   3. The `officialUrl` is the legally safest pointer for citations.
 *
 * To actually enable a source, an operator must:
 *   - read the source's Terms of Use,
 *   - set `termsNotice.acknowledged = true` in their own config,
 *   - and provide a working connector class (the placeholder here will
 *     refuse to fetch).
 *
 * All connector types are `'official_search_page_placeholder'` because
 * none of these sources publishes a stable, non-JS catalogue or open API
 * as of this writing. As the ecosystem evolves, replace the connector
 * type and the constructor accordingly.
 */
import type { SourceInfo } from '../../types.js';

/** Conservative default rate-limit. Real per-source numbers should be lower. */
const CONSERVATIVE_RATE_LIMIT = {
  requestsPerMinute: 6,
  requestsPerHour: 60,
  minDelayMs: 10_000,
  backoffOn429: true,
} as const;

const HUKUKOS_UA =
  'HukukOS-LegalSourceConnector/0.1 (+https://github.com/hukukos/hukukos; contact@hukukos.example)';

function placeholderInfo(opts: {
  id: string;
  displayName: string;
  description: string;
  authority: string;
  officialUrl: string;
  documentKind: SourceInfo['documentKind'];
  termsUrl?: string;
  robotsUrl?: string;
}): SourceInfo {
  return {
    id: opts.id,
    displayName: opts.displayName,
    description: opts.description,
    jurisdiction: 'TR',
    language: 'tr',
    officialUrl: opts.officialUrl,
    authority: opts.authority,
    connectorType: 'official_search_page_placeholder',
    documentKind: opts.documentKind,
    requiresNetwork: true,
    termsNotice: {
      ...(opts.termsUrl !== undefined ? { termsUrl: opts.termsUrl } : {}),
      notice:
        `Automated access to ${opts.displayName} is disabled by default. ` +
        `Operators must review the source's Terms of Use and set ` +
        `termsNotice.acknowledged = true before enabling any fetcher.`,
      acknowledged: false,
    },
    robotsPolicy: {
      ...(opts.robotsUrl !== undefined ? { robotsUrl: opts.robotsUrl } : {}),
      respectsRobotsTxt: true,
      userAgent: HUKUKOS_UA,
    },
    rateLimitPolicy: CONSERVATIVE_RATE_LIMIT,
  };
}

export const TR_CONSTITUTION_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'tr-constitution',
  displayName: 'T.C. Anayasası (1982)',
  description:
    'Republic of Türkiye Constitution (Law No. 2709). Published by TBMM and republished on mevzuat.gov.tr.',
  authority: 'TBMM',
  officialUrl: 'https://www.mevzuat.gov.tr/MevzuatMetin/1.5.2709.pdf',
  documentKind: 'constitution',
  termsUrl: 'https://www.mevzuat.gov.tr/Hakkimizda.aspx',
  robotsUrl: 'https://www.mevzuat.gov.tr/robots.txt',
});

export const RESMI_GAZETE_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'resmi-gazete',
  displayName: 'Resmî Gazete',
  description:
    'Official Gazette of the Republic of Türkiye — the publication of record for new laws, regulations, and official acts.',
  authority: 'Cumhurbaşkanlığı (Mevzuat Genel Müdürlüğü)',
  officialUrl: 'https://www.resmigazete.gov.tr/',
  documentKind: 'official_gazette_issue',
  termsUrl: 'https://www.resmigazete.gov.tr/',
  robotsUrl: 'https://www.resmigazete.gov.tr/robots.txt',
});

export const AYM_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'aym-decisions',
  displayName: 'Anayasa Mahkemesi Kararları',
  description:
    'Constitutional Court of the Republic of Türkiye — individual application and norm-control decisions.',
  authority: 'Anayasa Mahkemesi',
  officialUrl: 'https://kararlarbilgibankasi.anayasa.gov.tr/',
  documentKind: 'court_decision',
  termsUrl: 'https://www.anayasa.gov.tr/',
  robotsUrl: 'https://www.anayasa.gov.tr/robots.txt',
});

export const YARGITAY_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'yargitay-decisions',
  displayName: 'Yargıtay Karar Arama',
  description:
    'Court of Cassation of Türkiye — civil and criminal precedent. The official portal requires interactive search.',
  authority: 'Yargıtay',
  officialUrl: 'https://karararama.yargitay.gov.tr/',
  documentKind: 'court_decision',
  termsUrl: 'https://www.yargitay.gov.tr/',
  robotsUrl: 'https://karararama.yargitay.gov.tr/robots.txt',
});

export const DANISTAY_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'danistay-decisions',
  displayName: 'Danıştay Karar Arama',
  description: 'Council of State of Türkiye — administrative-law precedent.',
  authority: 'Danıştay',
  officialUrl: 'https://karararama.danistay.gov.tr/',
  documentKind: 'court_decision',
  termsUrl: 'https://www.danistay.gov.tr/',
  robotsUrl: 'https://karararama.danistay.gov.tr/robots.txt',
});

export const UYAP_PRECEDENT_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'uyap-precedent',
  displayName: 'UYAP Emsal Karar (Placeholder)',
  description:
    'UYAP Emsal Karar — bar-association login required. HukukOS ships no scraper; operators with credentials must provide a custom connector.',
  authority: 'Adalet Bakanlığı (UYAP)',
  officialUrl: 'https://emsal.uyap.gov.tr/',
  documentKind: 'court_decision',
  termsUrl: 'https://www.uyap.gov.tr/',
});

export const KVKK_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'kvkk',
  displayName: 'Kişisel Verileri Koruma Kurulu Kararları ve Rehberleri',
  description:
    'Personal Data Protection Authority — board decisions, guidelines, and Q&A. Use only the published portal.',
  authority: 'Kişisel Verileri Koruma Kurumu',
  officialUrl: 'https://www.kvkk.gov.tr/',
  documentKind: 'guideline',
  termsUrl: 'https://www.kvkk.gov.tr/',
  robotsUrl: 'https://www.kvkk.gov.tr/robots.txt',
});

export const TRADE_MINISTRY_CONSUMER_SOURCE_INFO: SourceInfo = placeholderInfo({
  id: 'tr-trade-ministry-consumer',
  displayName: 'Ticaret Bakanlığı — Tüketici Rehberleri',
  description:
    'Ministry of Trade consumer-protection guidance, FAQs, and arbitration committee notices.',
  authority: 'Ticaret Bakanlığı (Tüketicinin Korunması Genel Müdürlüğü)',
  officialUrl: 'https://tuketici.ticaret.gov.tr/',
  documentKind: 'consumer_guidance',
  termsUrl: 'https://www.ticaret.gov.tr/',
  robotsUrl: 'https://tuketici.ticaret.gov.tr/robots.txt',
});

export const ALL_TURKEY_SOURCE_INFOS: readonly SourceInfo[] = [
  TR_CONSTITUTION_SOURCE_INFO,
  RESMI_GAZETE_SOURCE_INFO,
  AYM_SOURCE_INFO,
  YARGITAY_SOURCE_INFO,
  DANISTAY_SOURCE_INFO,
  UYAP_PRECEDENT_SOURCE_INFO,
  KVKK_SOURCE_INFO,
  TRADE_MINISTRY_CONSUMER_SOURCE_INFO,
];
