/**
 * Repository tests — matter precedents.
 *
 * Hits a real Postgres database via the shared harness. The
 * DATABASE_URL (or DATABASE_URL_TEST) must be set for the suite to
 * run. If neither is set, tests are skipped.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { isOk } from '@hukukos/core';
import {
  attachMatterPrecedent,
  detachMatterPrecedent,
  listMatterPrecedents,
} from '../repositories/matter-precedents';
import {
  setupTestContext,
  registerTestHooks,
  getTestContext,
  insertUser,
  insertLegalMatter,
} from './harness';
import { HAS_DATABASE } from './has-db';

registerTestHooks();

beforeAll(async () => {
  await setupTestContext();
});

describe.skipIf(!HAS_DATABASE)('MatterPrecedentsRepository', () => {
  it('attach inserts a new row', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matterId = await insertLegalMatter(db, userId);
    const precedentId = randomUUID();
    const r = await attachMatterPrecedent(db, {
      matterId,
      precedentId,
      addedBy: userId,
    });
    expect(isOk(r)).toBe(true);
    if (r.ok) {
      expect(r.value.matterId).toBe(matterId);
      expect(r.value.precedentId).toBe(precedentId);
      expect(r.value.addedBy).toBe(userId);
      expect(r.value.note).toBeNull();
    }
  });

  it('attach is idempotent and updates the note on conflict', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matterId = await insertLegalMatter(db, userId);
    const precedentId = randomUUID();
    const first = await attachMatterPrecedent(db, {
      matterId,
      precedentId,
      addedBy: userId,
      note: 'initial',
    });
    if (!first.ok) throw first.error;
    const second = await attachMatterPrecedent(db, {
      matterId,
      precedentId,
      addedBy: userId,
      note: 'updated',
    });
    expect(isOk(second)).toBe(true);
    if (second.ok) {
      expect(second.value.matterId).toBe(matterId);
      expect(second.value.precedentId).toBe(precedentId);
      expect(second.value.addedBy).toBe(userId);
      expect(second.value.note).toBe('updated');
    }
  });

  it('detach removes a row', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matterId = await insertLegalMatter(db, userId);
    const precedentId = randomUUID();
    await attachMatterPrecedent(db, {
      matterId,
      precedentId,
      addedBy: userId,
    });
    const det = await detachMatterPrecedent(db, matterId, precedentId);
    expect(isOk(det)).toBe(true);
    const list = await listMatterPrecedents(db, matterId);
    expect(isOk(list)).toBe(true);
    if (list.ok) {
      expect(list.value).toHaveLength(0);
    }
  });

  it('detach is a no-op when the row does not exist', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matterId = await insertLegalMatter(db, userId);
    const det = await detachMatterPrecedent(db, matterId, randomUUID());
    expect(isOk(det)).toBe(true);
    const list = await listMatterPrecedents(db, matterId);
    expect(isOk(list)).toBe(true);
    if (list.ok) {
      expect(list.value).toHaveLength(0);
    }
  });

  it('listForMatter returns only that matter\'s rows', async () => {
    const { db } = getTestContext();
    const u1 = await insertUser(db);
    const m1 = await insertLegalMatter(db, u1);
    const m2 = await insertLegalMatter(db, u1);
    await attachMatterPrecedent(db, {
      matterId: m1,
      precedentId: randomUUID(),
      addedBy: u1,
    });
    await attachMatterPrecedent(db, {
      matterId: m1,
      precedentId: randomUUID(),
      addedBy: u1,
    });
    await attachMatterPrecedent(db, {
      matterId: m2,
      precedentId: randomUUID(),
      addedBy: u1,
    });
    const r = await listMatterPrecedents(db, m1);
    expect(isOk(r)).toBe(true);
    if (r.ok) {
      expect(r.value).toHaveLength(2);
      expect(r.value.every((row) => row.matterId === m1)).toBe(true);
    }
  });
});
