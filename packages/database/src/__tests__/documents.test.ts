/**
 * Repository tests — generated documents.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { isOk, isErr } from '@hukukos/core';
import {
  createGeneratedDocument,
  getGeneratedDocument,
  listDocumentVersions,
  appendDocumentVersion,
} from '../repositories/documents';
import { createLegalMatter } from '../repositories/matters';
import {
  setupTestContext,
  registerTestHooks,
  getTestContext,
  insertUser,
} from './harness';
import { HAS_DATABASE } from './has-db';

registerTestHooks();

beforeAll(async () => {
  await setupTestContext();
});

describe.skipIf(!HAS_DATABASE)('generated document repository', () => {
  it('creates a draft document and the first version', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matter = await createLegalMatter(db, {
      title: 'doc matter',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!matter.ok) throw matter.error;
    const created = await createGeneratedDocument(db, {
      matterId: matter.value.id,
      documentType: 'court_petition',
      title: 'Dilekçe taslağı',
      createdBy: userId,
      bodyJson: { sections: [] },
    });
    expect(isOk(created)).toBe(true);
    const fetched = await getGeneratedDocument(db, created.ok ? created.value.id : '');
    expect(fetched).toBeTruthy();
    expect(fetched?.status).toBe('draft');
  });

  it('rejects a document without a title', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matter = await createLegalMatter(db, {
      title: 'doc matter',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!matter.ok) throw matter.error;
    const result = await createGeneratedDocument(db, {
      matterId: matter.value.id,
      documentType: 'court_petition',
      title: '',
      createdBy: userId,
    });
    expect(isErr(result)).toBe(true);
  });

  it('rejects a document without a createdBy', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matter = await createLegalMatter(db, {
      title: 'doc matter',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!matter.ok) throw matter.error;
    const result = await createGeneratedDocument(db, {
      matterId: matter.value.id,
      documentType: 'court_petition',
      title: 'X',
      createdBy: '',
    });
    expect(isErr(result)).toBe(true);
  });

  it('appends a new version and updates currentVersionId', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matter = await createLegalMatter(db, {
      title: 'doc matter',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!matter.ok) throw matter.error;
    const created = await createGeneratedDocument(db, {
      matterId: matter.value.id,
      documentType: 'court_petition',
      title: 'Dilekçe',
      createdBy: userId,
      bodyJson: { v: 1 },
    });
    if (!created.ok) throw created.error;
    const v2 = await appendDocumentVersion(db, {
      documentId: created.value.id,
      label: 'lawyer edit 1',
      bodyJson: { v: 2 },
      changeSummary: 'first edit',
      createdBy: userId,
    });
    expect(isOk(v2)).toBe(true);
    if (v2.ok) {
      expect(v2.value.versionNumber).toBe('2');
    }
    const versions = await listDocumentVersions(db, created.value.id);
    expect(versions.length).toBe(2);
    expect(versions.map((v) => v.versionNumber).sort()).toEqual(['1', '2']);
  });

  it('returns NotFoundError when appending to a non-existent document', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const result = await appendDocumentVersion(db, {
      documentId: '00000000-0000-0000-0000-000000000000',
      bodyJson: {},
      createdBy: userId,
    });
    expect(isErr(result)).toBe(true);
    if (!result.ok) {
      expect((result.error as { code?: string }).code).toBe('NOT_FOUND');
    }
  });

  it('preserves generated_from_sources denormalised data', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matter = await createLegalMatter(db, {
      title: 'doc matter',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!matter.ok) throw matter.error;
    const created = await createGeneratedDocument(db, {
      matterId: matter.value.id,
      documentType: 'court_petition',
      title: 'Citations matter',
      createdBy: userId,
      generatedFromSourcesJson: [
        { sourceId: 'src-1', locator: 'Madde 5', quote: 'foo' },
      ],
      generatedFromEvidenceJson: [{ evidenceId: 'ev-1' }],
    });
    if (!created.ok) throw created.error;
    const fetched = await getGeneratedDocument(db, created.value.id);
    expect(fetched?.generatedFromSourcesJson).toEqual([
      { sourceId: 'src-1', locator: 'Madde 5', quote: 'foo' },
    ]);
    expect(fetched?.generatedFromEvidenceJson).toEqual([{ evidenceId: 'ev-1' }]);
  });
});
