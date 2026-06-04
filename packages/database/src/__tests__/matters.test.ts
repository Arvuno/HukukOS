/**
 * Repository tests — legal matters.
 *
 * Hits a real Postgres database via the shared harness. The
 * DATABASE_URL (or DATABASE_URL_TEST) must be set for the suite to
 * run. If neither is set, tests are skipped.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { isOk, isErr } from '@hukukos/core';
import {
  createLegalMatter,
  getLegalMatter,
  updateLegalMatterDsl,
  appendMatterEvent,
  countMatterFacts,
  countMatterEvidence,
  getMatterEvents,
  getMatterFacts,
} from '../repositories/matters';
import {
  setupTestContext,
  registerTestHooks,
  getTestContext,
  insertUser,
  insertOrganization,
} from './harness';
import { HAS_DATABASE } from './has-db';

registerTestHooks();

beforeAll(async () => {
  await setupTestContext();
});

describe.skipIf(!HAS_DATABASE)('legal matter repository', () => {
  it('creates a legal matter and returns its id', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const result = await createLegalMatter(db, {
      title: 'Demo matter',
      createdBy: userId,
      jurisdiction: 'TR',
      domain: 'labor_law',
      workflowType: 'employment_complaint',
      structuredDslJson: { id: 'mtr_test', schemaVersion: '1.0' },
    });
    expect(isOk(result)).toBe(true);
    if (result.ok) {
      expect(result.value.id).toBeTypeOf('string');
    }
  });

  it('rejects a matter without a title', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const result = await createLegalMatter(db, {
      title: '',
      createdBy: userId,
      structuredDslJson: {},
    });
    expect(isErr(result)).toBe(true);
  });

  it('rejects a matter without createdBy', async () => {
    const { db } = getTestContext();
    const result = await createLegalMatter(db, {
      title: 'No creator',
      createdBy: '',
      structuredDslJson: {},
    });
    expect(isErr(result)).toBe(true);
  });

  it('fetches a matter by id', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const created = await createLegalMatter(db, {
      title: 'Fetch me',
      createdBy: userId,
      structuredDslJson: { hello: 'world' },
    });
    if (!created.ok) throw created.error;
    const fetched = await getLegalMatter(db, created.value.id);
    expect(isOk(fetched)).toBe(true);
    if (fetched.ok) {
      expect(fetched.value.id).toBe(created.value.id);
      expect(fetched.value.title).toBe('Fetch me');
      expect(fetched.value.structuredDslJson).toEqual({ hello: 'world' });
    }
  });

  it('returns NotFoundError for an unknown matter', async () => {
    const { db } = getTestContext();
    const result = await getLegalMatter(
      db,
      '00000000-0000-0000-0000-000000000000',
    );
    expect(isErr(result)).toBe(true);
    if (!result.ok) {
      expect((result.error as { code?: string }).code).toBe('NOT_FOUND');
    }
  });

  it('updates the structured DSL and appends an event', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const created = await createLegalMatter(db, {
      title: 'Update me',
      createdBy: userId,
      structuredDslJson: { version: 1 },
    });
    if (!created.ok) throw created.error;
    const updated = await updateLegalMatterDsl(db, {
      matterId: created.value.id,
      structuredDslJson: { version: 2 },
      actorUserId: userId,
    });
    expect(isOk(updated)).toBe(true);
    if (updated.ok) {
      expect(updated.value.id).toBe(created.value.id);
    }
    const events = await getMatterEvents(db, created.value.id);
    const eventTypes = events.map((e) => e.eventType);
    expect(eventTypes).toContain('dsl_updated');
  });

  it('appends matter events with a payload', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const created = await createLegalMatter(db, {
      title: 'Append events',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!created.ok) throw created.error;
    const ev = await appendMatterEvent(db, {
      matterId: created.value.id,
      eventType: 'custom_event',
      payload: { hello: 'world' },
      actorUserId: userId,
    });
    expect(isOk(ev)).toBe(true);
    const events = await getMatterEvents(db, created.value.id);
    const found = events.find((e) => e.eventType === 'custom_event');
    expect(found).toBeDefined();
    expect(found?.payload).toEqual({ hello: 'world' });
  });

  it('counts facts and evidence (empty)', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const created = await createLegalMatter(db, {
      title: 'Count',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!created.ok) throw created.error;
    expect(await countMatterFacts(db, created.value.id)).toBe(0);
    expect(await countMatterEvidence(db, created.value.id)).toBe(0);
  });

  it('persists a matter scoped to an organization', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const orgId = await insertOrganization(db, { slug: 'test-org' });
    const created = await createLegalMatter(db, {
      title: 'Org matter',
      createdBy: userId,
      organizationId: orgId,
      structuredDslJson: {},
    });
    if (!created.ok) throw created.error;
    const fetched = await getLegalMatter(db, created.value.id);
    if (!fetched.ok) throw fetched.error;
    expect(fetched.value.organizationId).toBe(orgId);
  });

  it('returns empty event list for a fresh matter', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const created = await createLegalMatter(db, {
      title: 'No events',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!created.ok) throw created.error;
    const facts = await getMatterFacts(db, created.value.id);
    expect(facts).toEqual([]);
  });
});
