# Runbook — Add a new legal source

> ⚠️ **Before you start.** Read the source's published Terms of Use and
> robots.txt. **Aggressive scraping is forbidden.** HukukOS will refuse
> to fetch from any source whose terms have not been explicitly
> acknowledged in code.

## TL;DR

1. Decide the **connector type** (`static_html`, `sitemap`, `api_json`, `manual_upload`, …).
2. Write a `SourceInfo` config — id, terms URL, robots URL, rate limit.
3. Pick or write a connector class (existing types cover most cases).
4. Register it in the relevant `ConnectorRegistry`.
5. Add a unit test using a `LocalFixtureConnector` for offline coverage.
6. **No change required** in `packages/rag` or any other package.

---

## Step 1 — Choose a connector type

| If the source is… | Use |
|---|---|
| A small, fixed list of stable HTML pages | `StaticHtmlConnector` |
| A small, fixed list of stable PDF documents | `StaticPdfConnector` |
| Crawlable via an XML sitemap | `SitemapConnector` |
| A JSON API | `ApiJsonConnector` |
| Operator-pushed uploads (court briefs, circulars) | `ManualUploadConnector` |
| A JS-only search UI, with no public API or sitemap | `OfficialSearchPagePlaceholderConnector` (do **not** scrape) |
| Internal test data | `LocalFixtureConnector` |

If none fit, subclass `BaseConnector` directly.

## Step 2 — Write the `SourceInfo`

Add the config under
`packages/legal-sources/src/connectors/configs/turkey/index.ts` (or your
own jurisdiction folder):

```ts
export const MY_SOURCE_INFO: SourceInfo = {
  id: 'my-source',
  displayName: 'My Source',
  description: 'Short description of what this source publishes.',
  jurisdiction: 'TR',
  language: 'tr',
  officialUrl: 'https://example.gov.tr/',
  authority: 'My Authority',
  connectorType: 'static_html',          // pick from ConnectorType
  documentKind: 'guideline',             // pick from SourceDocumentKind
  requiresNetwork: true,
  termsNotice: {
    termsUrl: 'https://example.gov.tr/terms',
    notice: 'See https://example.gov.tr/terms — operator must comply.',
    acknowledged: false,                 // operator must set this to true
  },
  robotsPolicy: {
    robotsUrl: 'https://example.gov.tr/robots.txt',
    respectsRobotsTxt: true,
    userAgent: 'HukukOS-Connector/0.1 (+contact@hukukos.example)',
  },
  rateLimitPolicy: {
    requestsPerMinute: 6,                // be conservative
    requestsPerHour: 60,
    minDelayMs: 10_000,
    backoffOn429: true,
  },
};
```

## Step 3 — Instantiate a connector

```ts
import {
  ConnectorRegistry,
  StaticHtmlConnector,
} from '@hukukos/legal-sources/connectors';
import { MY_SOURCE_INFO } from './my-source-config';

const connector = new StaticHtmlConnector({
  info: MY_SOURCE_INFO,
  entries: [
    {
      externalId: 'doc-1',
      title: 'Title of document 1',
      url: 'https://example.gov.tr/doc-1.html',
      publishedAt: '2025-01-01',
    },
  ],
});
```

## Step 4 — Register and sync

```ts
const registry = new ConnectorRegistry();
registry.register(connector);

// Sync a single source.
const { documents, failures } = await registry.syncAll('my-source');
console.log(`Ingested ${documents.length} documents, ${failures.length} failed.`);
```

`syncAll()` runs `discover()` then `ingest()` per discovery. Documents
that fail validation are returned in `failures` with a typed error.

## Step 5 — Acknowledge the terms

Until `termsNotice.acknowledged` is `true`, every `ingest()` call
returns `ConnectorError('TERMS_NOT_ACKNOWLEDGED', …)`. To enable:

```ts
const info: SourceInfo = {
  ...MY_SOURCE_INFO,
  termsNotice: { ...MY_SOURCE_INFO.termsNotice, acknowledged: true },
};
```

Acknowledgement is **per deployment** and should be set in operator
config, not in shared source code, unless your legal review has cleared
the source for general use.

## Step 6 — Add a test

Tests live next to the connector code. The pattern:

```ts
import { describe, expect, it } from 'vitest';
import { LocalFixtureConnector } from '@hukukos/legal-sources/connectors';
import { MY_SOURCE_INFO } from './my-source-config';

describe('my-source connector', () => {
  it('ingests the bundled fixture cleanly', async () => {
    const c = new LocalFixtureConnector({
      info: { ...MY_SOURCE_INFO, connectorType: 'local_fixture',
              termsNotice: { ...MY_SOURCE_INFO.termsNotice, acknowledged: true } },
      fixtures: [{ externalId: 'doc-1', title: 'Fixture', body: '# Doc 1\n\nMADDE 1 — Test.\n' }],
    });
    const discoveries = await c.discover();
    if (!discoveries.ok) throw new Error('discover failed');
    const first = discoveries.value[0];
    if (!first) throw new Error('no discovery');
    const result = await c.ingest(first);
    expect(result.ok).toBe(true);
  });
});
```

Run with `pnpm --filter @hukukos/legal-sources test`.

## Step 7 — Verify nothing else broke

```bash
pnpm --filter @hukukos/legal-sources typecheck
pnpm --filter @hukukos/legal-sources lint
pnpm --filter @hukukos/legal-sources test
pnpm --filter @hukukos/legal-sources build
pnpm --filter @hukukos/rag build      # confirms RAG core untouched
```

If your change touched anything other than `connectors/`, ask why —
the connector system is designed so new sources never need to modify
package boundaries.

## What to do **not** do

- ❌ Add custom retry/backoff logic that exceeds the declared rate limit.
- ❌ Strip the `termsNotice` check from `BaseConnector.ingest()`.
- ❌ Hard-code a connector instance inside `packages/rag` or any app.
- ❌ Commit credentials, cookies, or session tokens.
- ❌ Use `OfficialSearchPagePlaceholderConnector` to "just scrape it
   anyway". The class refuses to fetch on purpose — replace it with a
   licensed integration instead.
- ❌ Lower a rate-limit ceiling without re-reading the source's terms.

## Where to file follow-ups

- New connector type request → architecture review.
- Source schema change → update normalize + chunk paths, bump fixture.
- Source goes offline → leave the placeholder, add a runbook note.
