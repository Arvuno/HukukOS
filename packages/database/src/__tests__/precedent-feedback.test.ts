/**
 * Repository tests — precedent feedback.
 *
 * Hits a real Postgres database via the shared harness. The
 * DATABASE_URL (or DATABASE_URL_TEST) must be set for the suite to
 * run. If neither is set, tests are skipped.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { isOk } from '@hukukos/core';
import {
  upsertPrecedentFeedback,
  listPrecedentFeedbackForMatter,
  listPrecedentFeedbackForUser,
} from '../repositories/precedent-feedback';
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

describe.skipIf(!HAS_DATABASE)('PrecedentFeedbackRepository', () => {
  it('upsert inserts a new row', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matterId = await insertLegalMatter(db, userId);
    const precedentId = randomUUID();
    const r = await upsertPrecedentFeedback(db, {
      matterId,
      precedentId,
      userId,
      useful: true,
    });
    expect(isOk(r)).toBe(true);
    if (r.ok) {
      expect(r.value.useful).toBe(true);
      expect(r.value.matterId).toBe(matterId);
      expect(r.value.precedentId).toBe(precedentId);
      expect(r.value.userId).toBe(userId);
    }
  });

  it('upsert updates on conflict (same matter+precedent+user)', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matterId = await insertLegalMatter(db, userId);
    const precedentId = randomUUID();
    const first = await upsertPrecedentFeedback(db, {
      matterId,
      precedentId,
      userId,
      useful: true,
    });
    if (!first.ok) throw first.error;
    const second = await upsertPrecedentFeedback(db, {
      matterId,
      precedentId,
      userId,
      useful: false,
      note: 'changed my mind',
    });
    expect(isOk(second)).toBe(true);
    if (second.ok) {
      expect(second.value.useful).toBe(false);
      expect(second.value.note).toBe('changed my mind');
      expect(second.value.id).toBe(first.value.id);
    }
  });

  it('listForMatter returns rows for the matter only', async () => {
    const { db } = getTestContext();
    const u1 = await insertUser(db);
    const u2 = await insertUser(db);
    const m1 = await insertLegalMatter(db, u1);
    const m2 = await insertLegalMatter(db, u1);
    await upsertPrecedentFeedback(db, {
      matterId: m1,
      precedentId: randomUUID(),
      userId: u1,
      useful: true,
    });
    await upsertPrecedentFeedback(db, {
      matterId: m1,
      precedentId: randomUUID(),
      userId: u2,
      useful: false,
    });
    await upsertPrecedentFeedback(db, {
      matterId: m2,
      precedentId: randomUUID(),
      userId: u1,
      useful: true,
    });
    const r = await listPrecedentFeedbackForMatter(db, m1);
    expect(isOk(r)).toBe(true);
    if (r.ok) {
      expect(r.value).toHaveLength(2);
      expect(r.value.every((row) => row.matterId === m1)).toBe(true);
    }
  });

  it('listForUser returns rows for the user only', async () => {
    const { db } = getTestContext();
    const u1 = await insertUser(db);
    const u2 = await insertUser(db);
    const matterId = await insertLegalMatter(db, u1);
    await upsertPrecedentFeedback(db, {
      matterId,
      precedentId: randomUUID(),
      userId: u1,
      useful: true,
    });
    await upsertPrecedentFeedback(db, {
      matterId,
      precedentId: randomUUID(),
      userId: u2,
      useful: false,
    });
    const r = await listPrecedentFeedbackForUser(db, u1);
    expect(isOk(r)).toBe(true);
    if (r.ok) {
      expect(r.value).toHaveLength(1);
      expect(r.value[0]?.userId).toBe(u1);
    }
  });
});
