import type { AgentRunT } from '@/lib/api/schemas/agent-run';
import { agentRunFixtures } from './fixtures/agent-runs';

const state = new Map<string, AgentRunT>(agentRunFixtures.map((r) => [r.id, structuredClone(r)]));

const STEP_DURATION_MS = 1400;
let timer: ReturnType<typeof setInterval> | null = null;

function tick() {
  for (const run of state.values()) {
    if (run.status !== 'running') continue;
    const currentIdx = run.steps.findIndex((s) => s.status === 'running');
    if (currentIdx >= 0) {
      const step = run.steps[currentIdx]!;
      step.status = 'succeeded';
      step.finishedAt = new Date().toISOString();
      step.durationMs = STEP_DURATION_MS;
      const next = run.steps[currentIdx + 1];
      if (next) {
        next.status = 'running';
        next.startedAt = new Date().toISOString();
      } else {
        run.status = 'succeeded';
        run.finishedAt = new Date().toISOString();
        run.confidence = 0.85;
        run.updatedAt = new Date().toISOString();
      }
    }
  }
}

export function startScriptedRun() {
  if (timer) return;
  // Kick off the first pending step of every running run.
  for (const run of state.values()) {
    if (run.status === 'running') {
      const first = run.steps[0];
      if (first && first.status === 'pending') {
        first.status = 'running';
        first.startedAt = new Date().toISOString();
      }
    }
  }
  timer = setInterval(tick, STEP_DURATION_MS);
}

export function scheduleAdvance(id: string): void {
  const run = state.get(id);
  if (!run) return;
  const first = run.steps[0];
  if (first && first.status === 'pending') {
    first.status = 'running';
    first.startedAt = new Date().toISOString();
  }
  if (!timer) startScriptedRun();
}

/** Stops the scripted tick interval. Pair with startScriptedRun() in test cleanup. */
export function stopScriptedRun(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function getRun(id: string): AgentRunT | undefined {
  return state.get(id);
}

export function listRunsForMatter(matterId: string): AgentRunT[] {
  return Array.from(state.values()).filter((r) => r.matterId === matterId);
}

export function addRun(run: AgentRunT): void {
  state.set(run.id, run);
}

export function resetRuns() {
  state.clear();
  for (const r of agentRunFixtures) {
    const cloned: AgentRunT = {
      ...r,
      steps: r.steps.map((s) => ({ ...s, status: 'pending' as const })),
    };
    state.set(r.id, cloned);
  }
}
