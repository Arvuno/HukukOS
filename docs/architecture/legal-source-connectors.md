# Legal Source Connectors — Architecture

> ⚠️ **Operator responsibility.** Every connector configured in HukukOS is
> subject to the source's Terms of Use, robots policy, and applicable
> Turkish law. HukukOS ships **no aggressive scraping logic**. Activating
> automated fetch against a real source requires the operator to read the
> source's published terms, set `termsNotice.acknowledged = true`, and
> respect the declared rate limits.

## Purpose

`packages/legal-sources` exposes a modular **connector system** for
ingesting legal materials (statutes, regulations, court decisions,
official-gazette issues, regulator guidance) from any number of
heterogeneous Turkish sources without hard-coding any of them into the
RAG engine or downstream packages.

A connector is the **only** approved path for new legal source material
to enter HukukOS. New sources are added by writing a new connector and
registering it — no other package has to change.

## Surface

The package now has two parallel surfaces:

| Surface | Used by | Purpose |
|---|---|---|
| `LegalSourceAdapter` (`adapter.ts`) | `@hukukos/rag` `HybridRetriever` | Live query side — `search`, `getStatute`, `getArticle`. |
| `LegalSourceConnector` (`connectors/`) | Ingestion workers, CLI sync | Discover → fetch → normalise → chunk → validate documents into storage. |

This document covers the connector surface. The adapter surface remains
unchanged for backwards compatibility with the RAG retriever.

## Lifecycle

Every connector implements the same 8-step lifecycle:

```
getSourceInfo()  → static metadata (id, jurisdiction, terms, rate limits)
       ↓
   discover()    → list of SourceDocumentDiscovery (cheap, no body)
       ↓
     fetch()     → SourceFetchResult (raw body + http metadata)
       ↓
  normalize()    → SourceNormalizeResult (clean text + extracted metadata)
       ↓
computeChecksum  → SHA-256 of normalised text (for update detection)
       ↓
extractMetadata  → SourceDocumentMetadata (authority, article #, court, ...)
       ↓
    chunk()      → SourceDocumentChunk[] (heading / article / paragraph)
       ↓
validateDocument → DocumentValidationResult (errors block, warnings advise)
```

`BaseConnector.ingest()` runs the full pipeline and returns a fully-formed
`SourceDocument`. Concrete connectors only have to implement the steps
where they actually differ from the defaults.

## Connector types

| Type | When to use |
|---|---|
| `local_fixture` | Tests, dev mode, guaranteed offline fallback. Serves in-memory documents. |
| `static_html` | A small, hand-curated list of stable HTML pages (e.g. canonical statute pages). |
| `static_pdf` | A small, hand-curated list of stable PDF documents. Requires either pre-extracted text or a `pdfExtract` callback. |
| `sitemap` | Discovery driven by an XML sitemap. Bounded by `maxUrls`. |
| `manual_upload` | Operator pushes documents in by hand (CLI, file upload). No I/O. |
| `api_json` | Source publishes a JSON API. Provider-specific request shape is injected. |
| `official_search_page_placeholder` | Source only exposes an interactive JS search page. **Refuses to fetch** — surfaces in dashboards, points operators at the official URL, and is a subclass anchor for licensed integrations. |

## Modularity guarantee

**Adding a new connector type, new source config, or new fixture never
requires a change to `packages/rag` or any other package.** This is
enforced two ways:

1. `LegalSourceConnector` and `ConnectorRegistry` are declared inside
   `packages/legal-sources/src/connectors/`. The RAG package imports
   `LegalSourceRegistry` (the adapter surface), not the connector
   surface. The two surfaces never cross-import.
2. The test
   `src/connectors/__tests__/connectors.test.ts`
   defines a brand-new connector inline and ingests a document through
   it end-to-end with no import from RAG. If a future change breaks
   that guarantee the test will fail.

## Safety design

### Terms acknowledgement

Every `SourceInfo` carries a `SourceTermsNotice` with an
`acknowledged` flag (default `false`). `BaseConnector.ingest()` checks
this flag before any fetch and refuses with
`ConnectorError('TERMS_NOT_ACKNOWLEDGED', ...)` if the operator has not
opted in. Local-fixture / manual-upload connectors set
`acknowledged: true` by default because they perform no network I/O.

### Robots policy

`SourceRobotsPolicy.respectsRobotsTxt` is a contract the connector
implementation **must** honour at fetch time. The HukukOS-shipped
connectors that perform real HTTP send a stable identifying User-Agent.

### Rate limiting

Every `BaseConnector` instance wires a `RateLimiter` that enforces
**three** caps simultaneously:

- `minDelayMs` between consecutive requests,
- `requestsPerMinute` rolling window,
- `requestsPerHour` rolling window,

plus exponential backoff on HTTP 429 when `backoffOn429: true`. The
default Turkey-placeholder policy is intentionally conservative
(6/min, 60/hour, 10s floor). Real connectors should publish numbers
**no higher** than what the source's Terms permit.

### Caching

Every fetch goes through `SourceCache` (default: bounded in-memory).
This prevents duplicate requests during a sync run and makes it
trivial to swap in Redis / Postgres for production.

### Checksum-based update detection

Sync state is `Record<documentId, sha256(normalisedText)>`. The
`hasDocumentChanged()` helper diffs the freshly-computed checksum
against the stored one. The checksum is over **normalised** text so
cosmetic whitespace changes upstream do not trigger spurious updates.

## File layout

```
packages/legal-sources/src/
  adapter.ts            ← existing read-side adapter (unchanged)
  registry.ts           ← existing SourceRegistry (unchanged)
  index.ts              ← re-exports both surfaces
  adapters/             ← existing query adapters (unchanged)
  connectors/
    types.ts            ← public types (no behaviour)
    connector.ts        ← LegalSourceConnector + BaseConnector + ConnectorError
    registry.ts         ← ConnectorRegistry (separate from SourceRegistry)
    checksum.ts         ← SHA-256 + hasDocumentChanged
    cache.ts            ← SourceCache + InMemorySourceCache
    rate-limit.ts       ← RateLimiter (3 windows + backoff)
    validate.ts         ← default document validator
    normalize/
      html.ts           ← strip scripts/styles, decode entities, preserve headings
      pdf.ts            ← placeholder — accepts pre-extracted text
    chunk/
      heading-aware.ts  ← Markdown-style `#` headings
      article-aware.ts  ← `MADDE N`, decision sections (`GEREKÇE`, `HÜKÜM`, ...)
      paragraph.ts      ← blank-line fallback with min/max merging
      index.ts          ← chunkText() with auto-fallback
    impl/
      local-fixture.connector.ts
      static-html.connector.ts
      static-pdf.connector.ts
      sitemap.connector.ts
      manual-upload.connector.ts
      api-json.connector.ts
      official-search-page-placeholder.connector.ts
    configs/
      turkey/index.ts   ← 8 Turkey source placeholders
      index.ts          ← createTurkeyPlaceholderRegistry()
    fixtures/
      tr-constitution-article-1.ts
      tbk-article-27.ts
      kvkk-article-4.ts
    __tests__/
      connectors.test.ts  ← 20 tests covering all of the above
```

## Bundled Turkey placeholders

`createTurkeyPlaceholderRegistry()` returns a registry pre-loaded with
all 8 placeholders. Each is shipped as
`official_search_page_placeholder` (refuses to fetch) **except** the
Constitution, which is swapped for a `LocalFixtureConnector` so dev
mode always has at least one working document.

| Source id | Authority | Document kind | Connector type |
|---|---|---|---|
| `tr-constitution` | TBMM | constitution | `local_fixture` (with 3 fixtures) |
| `resmi-gazete` | Cumhurbaşkanlığı | official_gazette_issue | placeholder |
| `aym-decisions` | Anayasa Mahkemesi | court_decision | placeholder |
| `yargitay-decisions` | Yargıtay | court_decision | placeholder |
| `danistay-decisions` | Danıştay | court_decision | placeholder |
| `uyap-precedent` | UYAP | court_decision | placeholder |
| `kvkk` | KVKK | guideline | placeholder |
| `tr-trade-ministry-consumer` | Ticaret Bakanlığı | consumer_guidance | placeholder |

The three bundled verbatim fixtures are:

- TC Anayasası, Madde 1 (Devletin şekli),
- 6098 Sayılı TBK, Madde 27 (Kesin hükümsüzlük),
- 6698 Sayılı KVKK, Madde 4 (Genel ilkeler).

See [`docs/runbooks/add-new-legal-source.md`](../runbooks/add-new-legal-source.md)
for the operator workflow to add a new source.
