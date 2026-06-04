/**
 * Repository tests — audit log.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { isOk, isErr } from '@hukukos/core';
import { recordAudit, listAudit } from '../repositories/audit';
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

describe.skipIf(!HAS_DATABASE)('audit log repository', () => {
  it('records an audit entry', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const r = await recordAudit(db, {
      actorUserId: userId,
      action: 'test.action',
      resourceKind: 'test',
      resourceId: 'x',
      details: { hello: 'world' },
    });
    expect(isOk(r)).toBe(true);
  });

  it('rejects audit without an action', async () => {
    const { db } = getTestContext();
    const r = await recordAudit(db, { action: '' });
    expect(isErr(r)).toBe(true);
  });

  it('lists audit entries in reverse chronological order', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    await recordAudit(db, { actorUserId: userId, action: 'a' });
    await recordAudit(db, { actorUserId: userId, action: 'b' });
    const list = await listAudit(db, { actorUserId: userId });
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(list[0]?.action).toBe('b');
  });

  it('filters audit by action', async () => {
    const { db } = getTestContext();
    await recordAudit(db, { action: 'unique.action' });
    const list = await listAudit(db, { action: 'unique.action' });
    expect(list.length).toBe(1);
  });
});
