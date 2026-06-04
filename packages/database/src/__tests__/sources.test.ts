/**
 * Repository tests — legal sources.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { isOk, isErr } from '@hukukos/core';
import {
  createLegalSource,
  listLegalSources,
  createLegalSourceDocument,
  listSourceDocuments,
  createSourceChunk,
  createPrecedent,
  listSourceChunks,
} from '../repositories/sources';
import {
  setupTestContext,
  registerTestHooks,
  getTestContext,
} from './harness';
import { HAS_DATABASE } from './has-db';

registerTestHooks();

beforeAll(async () => {
  await setupTestContext();
});

describe.skipIf(!HAS_DATABASE)('legal sources repository', () => {
  it('creates a legal source with a unique code', async () => {
    const { db } = getTestContext();
    const r = await createLegalSource(db, {
      code: 'tr-test-source',
      name: 'Test Source',
      sourceType: 'statute',
    });
    expect(isOk(r)).toBe(true);
  });

  it('rejects a source without a code', async () => {
    const { db } = getTestContext();
    const r = await createLegalSource(db, {
      code: '',
      name: 'X',
      sourceType: 'statute',
    });
    expect(isErr(r)).toBe(true);
  });

  it('lists sources filtered by type', async () => {
    const { db } = getTestContext();
    await createLegalSource(db, {
      code: 'a-statute',
      name: 'A',
      sourceType: 'statute',
    });
    await createLegalSource(db, {
      code: 'b-case',
      name: 'B',
      sourceType: 'case_law',
    });
    const all = await listLegalSources(db);
    expect(all.length).toBeGreaterThanOrEqual(2);
    const statutes = await listLegalSources(db, { sourceType: 'statute' });
    expect(statutes.every((s) => s.sourceType === 'statute')).toBe(true);
  });

  it('creates a source document and lists it', async () => {
    const { db } = getTestContext();
    const source = await createLegalSource(db, {
      code: 'doc-source',
      name: 'Doc Source',
      sourceType: 'statute',
    });
    if (!source.ok) throw source.error;
    const doc = await createLegalSourceDocument(db, {
      sourceId: source.value.id,
      sourceType: 'statute',
      title: 'A document',
      checksum: 'a'.repeat(64),
    });
    expect(isOk(doc)).toBe(true);
    const docs = await listSourceDocuments(db, source.value.id);
    expect(docs.length).toBe(1);
  });

  it('inserts chunks in order', async () => {
    const { db } = getTestContext();
    const source = await createLegalSource(db, {
      code: 'chunk-source',
      name: 'Chunk Source',
      sourceType: 'statute',
    });
    if (!source.ok) throw source.error;
    const doc = await createLegalSourceDocument(db, {
      sourceId: source.value.id,
      sourceType: 'statute',
      title: 'Chunked doc',
    });
    if (!doc.ok) throw doc.error;
    await createSourceChunk(db, {
      documentId: doc.value.id,
      chunkIndex: 0,
      chunkText: 'first',
    });
    await createSourceChunk(db, {
      documentId: doc.value.id,
      chunkIndex: 1,
      chunkText: 'second',
    });
    const chunks = await listSourceChunks(db, doc.value.id);
    expect(chunks.map((c) => c.chunkIndex)).toEqual([0, 1]);
    expect(chunks.map((c) => c.chunkText)).toEqual(['first', 'second']);
  });

  it('rejects duplicate chunk index for the same document', async () => {
    const { db } = getTestContext();
    const source = await createLegalSource(db, {
      code: 'dup-chunk-source',
      name: 'Dup',
      sourceType: 'statute',
    });
    if (!source.ok) throw source.error;
    const doc = await createLegalSourceDocument(db, {
      sourceId: source.value.id,
      sourceType: 'statute',
      title: 'Dup doc',
    });
    if (!doc.ok) throw doc.error;
    await createSourceChunk(db, {
      documentId: doc.value.id,
      chunkIndex: 0,
      chunkText: 'first',
    });
    const dup = await createSourceChunk(db, {
      documentId: doc.value.id,
      chunkIndex: 0,
      chunkText: 'duplicate',
    });
    expect(isErr(dup)).toBe(true);
  });

  it('creates a precedent', async () => {
    const { db } = getTestContext();
    const r = await createPrecedent(db, {
      court: 'Yargıtay 9. HD',
      decisionNumber: '2024/1',
      decisionDate: new Date('2024-01-01'),
      title: 'A precedent',
    });
    expect(isOk(r)).toBe(true);
  });

  it('rejects a precedent without required fields', async () => {
    const { db } = getTestContext();
    const r = await createPrecedent(db, {
      court: '',
      decisionNumber: '1',
      decisionDate: new Date(),
      title: 'X',
    });
    expect(isErr(r)).toBe(true);
  });
});
