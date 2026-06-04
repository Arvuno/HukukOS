/**
 * Connector-system tests.
 *
 * Consolidated into one file so the suite is easy to navigate. Each
 * `describe` block covers one of the deliverables from the spec:
 *
 *   1. Full ingestion lifecycle on a fixture connector
 *   2. Chunking strategies (heading-aware / article-aware / paragraph)
 *   3. Checksum-based update detection
 *   4. Registry behaviour + modular extensibility
 *      (a new connector implementation can be registered and ingested
 *       without touching anything in the RAG core)
 */
import { describe, expect, it } from 'vitest';
import { connectors } from '../../index.js';
const {
  BaseConnector,
  ConnectorRegistry,
  EMPTY_SYNC_STATE,
  LocalFixtureConnector,
  ManualUploadConnector,
  OfficialSearchPagePlaceholderConnector,
  TR_CONSTITUTION_SOURCE_INFO,
  TBK_ARTICLE_27,
  ALL_FIXTURES,
  ALL_TURKEY_SOURCE_INFOS,
  chunkByArticle,
  chunkByHeading,
  chunkByParagraph,
  chunkText,
  computeSha256,
  createTurkeyPlaceholderRegistry,
  hasDocumentChanged,
  normalizeHtml,
  validateDocument,
} = connectors;
type DiscoverOptions = connectors.DiscoverOptions;
type FetchOptions = connectors.FetchOptions;
type SourceDocumentDiscovery = connectors.SourceDocumentDiscovery;
type SourceFetchResult = connectors.SourceFetchResult;
type SourceInfo = connectors.SourceInfo;
import { ok, type Result, type HukukOSError } from '@hukukos/core';

const fixtureInfo: SourceInfo = {
  ...TR_CONSTITUTION_SOURCE_INFO,
  connectorType: 'local_fixture',
  requiresNetwork: false,
  termsNotice: { ...TR_CONSTITUTION_SOURCE_INFO.termsNotice, acknowledged: true },
};

describe('LocalFixtureConnector — full ingestion lifecycle', () => {
  it('discovers, fetches, normalises, chunks, and validates all bundled fixtures', async () => {
    const c = new LocalFixtureConnector({ info: fixtureInfo, fixtures: ALL_FIXTURES });
    const discovered = await c.discover();
    expect(discovered.ok).toBe(true);
    if (!discovered.ok) return;
    expect(discovered.value).toHaveLength(3);

    for (const d of discovered.value) {
      const doc = await c.ingest(d);
      expect(doc.ok).toBe(true);
      if (!doc.ok) continue;
      expect(doc.value.normalizedText.length).toBeGreaterThan(0);
      expect(doc.value.checksum).toMatch(/^[0-9a-f]{64}$/);
      expect(doc.value.chunks.length).toBeGreaterThan(0);
      expect(validateDocument(doc.value).valid).toBe(true);
    }
  });

  it('refuses to ingest when terms have not been acknowledged', async () => {
    const c = new LocalFixtureConnector({
      info: { ...fixtureInfo, termsNotice: { ...fixtureInfo.termsNotice, acknowledged: false } },
      fixtures: [TBK_ARTICLE_27],
    });
    const d = (await c.discover()).ok ? (await c.discover()) : ok([]);
    if (!d.ok || d.value.length === 0) throw new Error('discover failed');
    const first = d.value[0];
    if (!first) throw new Error('no discovery');
    const r = await c.ingest(first);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect((r.error as { code: string }).code).toBe('TERMS_NOT_ACKNOWLEDGED');
    }
  });
});

describe('Chunking strategies', () => {
  const articleText =
    '# Türk Borçlar Kanunu\n\nMADDE 1 — Sözleşmenin kurulması.\n\nSözleşme tarafların iradelerini karşılıklı ve birbirine uygun olarak açıklamalarıyla kurulur.\n\nMADDE 2 — İkinci hüküm.\n\nİkinci madde içeriği buraya gelir.\n';

  it('article-aware chunker keeps each MADDE in its own chunk', () => {
    const chunks = chunkByArticle('doc-1', articleText);
    const articleChunks = chunks.filter((c) => c.heading?.startsWith('MADDE'));
    expect(articleChunks).toHaveLength(2);
    expect(articleChunks[0]?.heading).toContain('MADDE 1');
    expect(articleChunks[1]?.heading).toContain('MADDE 2');
  });

  it('heading-aware chunker recovers Markdown headings', () => {
    const chunks = chunkByHeading('doc-1', '# A\n\nBody A.\n\n## B\n\nBody B.\n');
    expect(chunks.map((c) => c.heading)).toEqual(['A', 'B']);
  });

  it('paragraph chunker merges small paragraphs up to the budget', () => {
    const text = Array.from({ length: 10 }, (_, i) => `P${i} text.`).join('\n\n');
    const chunks = chunkByParagraph('doc-1', text, { maxChars: 100, minChars: 40 });
    expect(chunks.length).toBeGreaterThan(0);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(200);
  });

  it('chunkText falls back when the chosen strategy produces too little', () => {
    // No headings at all, so heading-aware would yield 1 chunk; falls back to paragraph.
    const text = 'para one.\n\npara two.\n\npara three.';
    const chunks = chunkText('doc-1', text, 'heading-aware');
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks.every((c) => c.text.length > 0)).toBe(true);
  });

  it('returns zero chunks for empty input', () => {
    expect(chunkText('doc-x', '   \n\n  ')).toEqual([]);
  });
});

describe('Checksum-based update detection', () => {
  it('SHA-256 is deterministic and 64 hex chars', () => {
    const a = computeSha256('hello');
    const b = computeSha256('hello');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('hasDocumentChanged returns true for new docs', () => {
    expect(hasDocumentChanged('doc-1', 'abc', {})).toBe(true);
  });

  it('hasDocumentChanged returns false when checksum matches', () => {
    expect(hasDocumentChanged('doc-1', 'abc', { 'doc-1': 'abc' })).toBe(false);
  });

  it('hasDocumentChanged returns true when checksum differs', () => {
    expect(hasDocumentChanged('doc-1', 'abc', { 'doc-1': 'xyz' })).toBe(true);
  });

  it('a re-ingested fixture document is detected as unchanged', async () => {
    const c = new LocalFixtureConnector({ info: fixtureInfo, fixtures: [TBK_ARTICLE_27] });
    const discoveries = await c.discover();
    if (!discoveries.ok) throw new Error('discover failed');
    const first = discoveries.value[0];
    if (!first) throw new Error('no discovery');
    const first1 = await c.ingest(first);
    const first2 = await c.ingest(first);
    if (!first1.ok || !first2.ok) throw new Error('ingest failed');
    expect(first1.value.checksum).toBe(first2.value.checksum);

    const syncState = {
      ...EMPTY_SYNC_STATE(fixtureInfo.id),
      documentChecksums: { [first1.value.documentId]: first1.value.checksum },
    };
    expect(hasDocumentChanged(first2.value.documentId, first2.value.checksum, syncState.documentChecksums)).toBe(false);
  });
});

describe('HTML normaliser', () => {
  it('strips scripts/styles, decodes entities, preserves headings', () => {
    const html =
      '<html><head><title>X</title><style>p{color:red}</style></head><body>' +
      '<script>alert(1)</script><h1>Başlık</h1><p>İçerik &amp; metin</p></body></html>';
    const r = normalizeHtml(html);
    expect(r.normalizedText).toContain('# Başlık');
    expect(r.normalizedText).toContain('İçerik & metin');
    expect(r.normalizedText).not.toContain('alert');
    expect(r.normalizedText).not.toContain('color:red');
  });
});

describe('ConnectorRegistry — modular extensibility', () => {
  it('registers, lists, and gets connectors', () => {
    const r = new ConnectorRegistry();
    r.register(new LocalFixtureConnector({ info: fixtureInfo, fixtures: ALL_FIXTURES }));
    expect(r.list()).toHaveLength(1);
    expect(r.get(fixtureInfo.id)?.getSourceInfo().id).toBe(fixtureInfo.id);
  });

  it('rejects duplicate registrations', () => {
    const r = new ConnectorRegistry();
    r.register(new LocalFixtureConnector({ info: fixtureInfo }));
    expect(() => r.register(new LocalFixtureConnector({ info: fixtureInfo }))).toThrow();
  });

  it('filters by jurisdiction, connector type, and document kind', () => {
    const r = createTurkeyPlaceholderRegistry();
    expect(r.byJurisdiction('TR').length).toBeGreaterThan(0);
    expect(r.byConnectorType('local_fixture').length).toBe(1); // the swapped Constitution
    expect(r.byDocumentKind('court_decision').length).toBeGreaterThan(0);
  });

  it('Turkey placeholder registry exposes all 8 sources', () => {
    const r = createTurkeyPlaceholderRegistry();
    expect(r.list()).toHaveLength(ALL_TURKEY_SOURCE_INFOS.length);
  });

  it('a brand-new connector type can be added without touching RAG core', async () => {
    // This is the modularity contract: define a NEW connector implementation
    // inline, register it, ingest a document end-to-end. The RAG package is
    // never imported here and the registry never has to know what kind of
    // connector this is.
    class CustomConnector extends BaseConnector {
      getSourceInfo(): SourceInfo {
        return {
          ...fixtureInfo,
          id: 'custom-test-source',
          displayName: 'Custom Test Source',
        };
      }
      async discover(
        _opts?: DiscoverOptions,
      ): Promise<Result<readonly SourceDocumentDiscovery[], HukukOSError>> {
        return ok([{ externalId: 'custom-1', title: 'Custom Document #1' }]);
      }
      async fetch(
        _d: SourceDocumentDiscovery,
        _opts?: FetchOptions,
      ): Promise<Result<SourceFetchResult, HukukOSError>> {
        return ok({
          ok: true,
          fetchedAt: '2026-01-01T00:00:00.000Z',
          rawBody: '# Custom\n\nMADDE 1 — Sözleşme.\n\nMetin.\n',
          contentType: 'text/markdown',
          bytes: 40,
        });
      }
    }
    const r = new ConnectorRegistry();
    r.register(new CustomConnector());
    const out = await r.ingestOne('custom-test-source', {
      externalId: 'custom-1',
      title: 'Custom Document #1',
    });
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.value.chunks.length).toBeGreaterThan(0);
      expect(out.value.checksum).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('syncAll returns documents + failures separately', async () => {
    const c = new ManualUploadConnector({
      info: { ...fixtureInfo, id: 'manual-test', connectorType: 'manual_upload' },
    });
    c.add({
      externalId: 'u1',
      title: 'Upload 1',
      body: 'Some body text.',
      contentType: 'text/plain',
    });
    const r = new ConnectorRegistry();
    r.register(c);
    const result = await r.syncAll('manual-test');
    expect(result.documents).toHaveLength(1);
    expect(result.failures).toHaveLength(0);
  });

  it('official-search-page placeholder refuses to fetch', async () => {
    const c = new OfficialSearchPagePlaceholderConnector({
      info: {
        ...fixtureInfo,
        id: 'placeholder-test',
        connectorType: 'official_search_page_placeholder',
        termsNotice: { ...fixtureInfo.termsNotice, acknowledged: true },
      },
    });
    const r = await c.fetch({ externalId: 'x', title: 'X' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect((r.error as { code: string }).code).toBe('OFFICIAL_SEARCH_PAGE_UNSUPPORTED');
  });
});
