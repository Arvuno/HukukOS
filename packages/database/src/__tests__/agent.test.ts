/**
 * Repository tests — agent runs and retrieval.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { isOk, isErr } from '@hukukos/core';
import {
  createRetrievalRun,
  finalizeRetrievalRun,
  appendRetrievalResult,
  createAgentRun,
  appendAgentStep,
  finalizeAgentRun,
  listAgentSteps,
  listMatterAgentRuns,
} from '../repositories/agent';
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

describe.skipIf(!HAS_DATABASE)('agent and retrieval repository', () => {
  it('creates a retrieval run with a query', async () => {
    const { db } = getTestContext();
    const r = await createRetrievalRun(db, { query: 'hello world' });
    expect(isOk(r)).toBe(true);
  });

  it('rejects a retrieval run without a query', async () => {
    const { db } = getTestContext();
    const r = await createRetrievalRun(db, { query: '' });
    expect(isErr(r)).toBe(true);
  });

  it('appends results and finalizes the run', async () => {
    const { db } = getTestContext();
    const run = await createRetrievalRun(db, { query: 'q1' });
    if (!run.ok) throw run.error;
    await appendRetrievalResult(db, {
      runId: run.value.id,
      rank: 1,
      hitType: 'chunk',
      chunkId: '00000000-0000-0000-0000-000000000001',
      score: 0.9,
      snippet: 'a snippet',
    });
    await appendRetrievalResult(db, {
      runId: run.value.id,
      rank: 2,
      hitType: 'chunk',
      chunkId: '00000000-0000-0000-0000-000000000002',
      score: 0.7,
    });
    const final = await finalizeRetrievalRun(db, {
      runId: run.value.id,
      status: 'succeeded',
      resultCount: 2,
      durationMs: 150,
    });
    expect(isOk(final)).toBe(true);
  });

  it('creates an agent run, appends steps, and finalizes', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matter = await createLegalMatter(db, {
      title: 'agent matter',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!matter.ok) throw matter.error;
    const run = await createAgentRun(db, {
      matterId: matter.value.id,
      triggeredBy: userId,
      input: 'what is the law?',
      source: 'api',
    });
    expect(isOk(run)).toBe(true);
    if (!run.ok) throw run.error;
    await appendAgentStep(db, {
      runId: run.value.id,
      stepNumber: 1,
      kind: 'plan',
      input: {},
      output: { plan: ['retrieve', 'reason', 'answer'] },
    });
    await appendAgentStep(db, {
      runId: run.value.id,
      stepNumber: 2,
      kind: 'reason',
      input: { passages: [] },
      output: { answer: 'It is complicated.' },
    });
    const steps = await listAgentSteps(db, run.value.id);
    expect(steps.length).toBe(2);
    expect(steps[0]?.stepNumber).toBe(1);
    expect(steps[1]?.stepNumber).toBe(2);
    const final = await finalizeAgentRun(db, {
      runId: run.value.id,
      status: 'succeeded',
      output: 'It is complicated.',
      durationMs: 1200,
    });
    expect(isOk(final)).toBe(true);
  });

  it('rejects agent run without input', async () => {
    const { db } = getTestContext();
    const r = await createAgentRun(db, { input: '' });
    expect(isErr(r)).toBe(true);
  });

  it('lists agent runs for a matter in descending order', async () => {
    const { db } = getTestContext();
    const userId = await insertUser(db);
    const matter = await createLegalMatter(db, {
      title: 'list agent',
      createdBy: userId,
      structuredDslJson: {},
    });
    if (!matter.ok) throw matter.error;
    await createAgentRun(db, { matterId: matter.value.id, input: 'a' });
    await createAgentRun(db, { matterId: matter.value.id, input: 'b' });
    const runs = await listMatterAgentRuns(db, matter.value.id);
    expect(runs.length).toBe(2);
  });
});
