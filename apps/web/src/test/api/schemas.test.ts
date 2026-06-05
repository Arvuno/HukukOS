import { describe, it, expect } from 'vitest';
import { AgentStep, AgentRun, StepKind, RunStatus, StepStatus } from '@/lib/api/schemas/agent-run';
import { Matter } from '@/lib/api/schemas/matter';

describe('agent-run schema (engine-aligned)', () => {
  it('parses a step with engine field names', () => {
    const step = AgentStep.parse({
      id: 'stp_1',
      index: 0,
      kind: 'intake',
      label: 'Hikâyeyi anla',
      status: 'succeeded',
      startedAt: '2026-06-05T10:00:00.000Z',
      finishedAt: '2026-06-05T10:00:01.000Z',
      durationMs: 1000,
      tags: ['phase:intake'],
      warnings: [],
    });
    expect(step.kind).toBe('intake');
    expect(step.label).toBe('Hikâyeyi anla');
    expect(step.status).toBe('succeeded');
  });

  it('rejects the legacy `type`/`name` shape', () => {
    const r = AgentStep.safeParse({
      id: 'stp_1', type: 'intake', name: 'old', status: 'complete',
    });
    expect(r.success).toBe(false);
  });

  it('parses an engine-shaped AgentRun', () => {
    const run = AgentRun.parse({
      id: 'run_1', matterId: 'mat_1', persona: 'citizen_assistant',
      workflow: 'citizen-story', status: 'running',
      confidence: 0,
      warnings: [], errors: [],
      createdAt: '2026-06-05T10:00:00.000Z',
      startedAt: '2026-06-05T10:00:00.000Z', updatedAt: '2026-06-05T10:00:00.000Z',
      steps: [],
    });
    expect(run.persona).toBe('citizen_assistant');
  });

  it('exposes engine-aligned enums', () => {
    expect(StepKind.options).toContain('intake');
    expect(StepKind.options).toContain('retrieve');
    expect(RunStatus.options).toContain('succeeded');
    expect(RunStatus.options).toContain('failed');
    expect(StepStatus.options).toContain('succeeded');
    expect(StepStatus.options).toContain('skipped');
  });

  it('exposes the full engine status/kind enum set', () => {
    // New StepKind values added in this fix.
    expect(StepKind.options).toContain('review');
    expect(StepKind.options).toContain('export');
    expect(StepKind.options).toContain('tool');
    expect(StepKind.options).toContain('wait');
    expect(StepKind.options).toContain('subagent');
    // New RunStatus values replacing the bogus 'needs_input'.
    expect(RunStatus.options).toContain('awaiting_user');
    expect(RunStatus.options).toContain('awaiting_lawyer');
    // New StepStatus values.
    expect(StepStatus.options).toContain('awaiting_user');
    expect(StepStatus.options).toContain('awaiting_lawyer');
  });

  it('rejects the bogus legacy "needs_input" run status', () => {
    expect(RunStatus.safeParse('needs_input').success).toBe(false);
  });

  it('rejects the "finalize" step kind (not in engine)', () => {
    expect(StepKind.safeParse('finalize').success).toBe(false);
  });

  it('rejects a step without startedAt (now required)', () => {
    const r = AgentStep.safeParse({
      id: 'stp_1',
      index: 0,
      kind: 'intake',
      label: 'x',
      status: 'succeeded',
      tags: [],
      warnings: [],
    });
    expect(r.success).toBe(false);
  });

  it('rejects a run without confidence (now required)', () => {
    const r = AgentRun.safeParse({
      id: 'run_1', matterId: 'mat_1', persona: 'citizen_assistant',
      workflow: 'citizen-story', status: 'running',
      warnings: [], errors: [],
      createdAt: '2026-06-05T10:00:00.000Z',
      updatedAt: '2026-06-05T10:00:00.000Z',
      steps: [],
    });
    expect(r.success).toBe(false);
  });
});

describe('Matter schema', () => {
  it('accepts a valid matter', () => {
    const result = Matter.safeParse({
      id: 'm1',
      title: 'Test',
      status: 'draft',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      jurisdiction: 'TR',
      createdAt: '2026-06-05T10:00:00.000+03:00',
      updatedAt: '2026-06-05T10:00:00.000+03:00',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(true);
  });

  it('rejects an unknown status', () => {
    const result = Matter.safeParse({
      id: 'm1',
      title: 'Test',
      status: 'unknown',
      workflowType: 'is-akdi-feshi',
      domain: 'is-hukuku',
      jurisdiction: 'TR',
      createdAt: '2026-06-05T10:00:00.000+03:00',
      updatedAt: '2026-06-05T10:00:00.000+03:00',
      parties: [],
      facts: [],
    });
    expect(result.success).toBe(false);
  });

});
