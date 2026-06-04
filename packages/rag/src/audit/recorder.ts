import type { Clock } from '../clock.js';
import type { ConfidenceReport } from '../types/flags.js';
import type {
  RetrievalApiKind,
  RetrievalConfigSnapshot,
  RetrievalRun,
  RetrievalRunStep,
  RetrievalStage,
} from './run.js';
import type { RetrievalFilters } from '../api/types.js';
import type { LegalDomain } from '@hukukos/legal-dsl';

export interface QueryPayload {
  original: string;
  expanded: string[];
  domain?: LegalDomain;
  matterId?: string;
}

let counter = 0;
function newRunId(): string {
  counter += 1;
  return `run_${counter.toString().padStart(6, '0')}`;
}

/**
 * RunRecorder — the only mutable state during a pipeline run.
 *
 * Stages call `record(stage, counts, explanation, details?)`. The recorder
 * is the only thing the pipeline writes to; everything else is pure.
 * `flush()` returns the assembled RetrievalRun; `finish()` is the last call.
 */
export class RunRecorder {
  private run: RetrievalRun | null = null;
  private stepCounter = 0;
  private lastStepStart: number | null = null;

  constructor(
    private readonly clock: Clock,
    private readonly kind: RetrievalApiKind,
  ) {}

  start(
    query: QueryPayload,
    filters: RetrievalFilters,
    config: RetrievalConfigSnapshot,
  ): RetrievalRun {
    const now = this.clock.now();
    this.run = {
      runId: newRunId(),
      kind: this.kind,
      startedAt: now.toISOString(),
      finishedAt: now.toISOString(),
      durationMs: 0,
      query,
      filters,
      config,
      steps: [],
      resultIds: [],
      confidence: { flags: [], evidence: {}, confidenceScore: 1 },
      heuristicsVersion: '1.0',
      summary: '',
    };
    this.stepCounter = 0;
    this.lastStepStart = now.getTime();
    return this.run;
  }

  async record(
    stage: RetrievalStage,
    counts: { in: number; out: number; dropped: number },
    explanation: string,
    details?: Record<string, unknown>,
  ): Promise<void> {
    if (!this.run) throw new Error('RunRecorder: call start() before record()');
    const now = this.clock.now();
    const startedAtMs = this.lastStepStart ?? now.getTime();
    const step: RetrievalRunStep = {
      stage,
      ordinal: this.stepCounter++,
      startedAt: new Date(startedAtMs).toISOString(),
      finishedAt: now.toISOString(),
      durationMs: now.getTime() - startedAtMs,
      counts,
      explanation,
      details,
    };
    this.run.steps.push(step);
    this.lastStepStart = now.getTime();
  }

  finish(confidence: ConfidenceReport, resultIds: number[], summary = ''): void {
    if (!this.run) throw new Error('RunRecorder: call start() before finish()');
    const now = this.clock.now();
    this.run.finishedAt = now.toISOString();
    this.run.durationMs = now.getTime() - new Date(this.run.startedAt).getTime();
    this.run.confidence = confidence;
    this.run.resultIds = resultIds;
    this.run.summary = summary;
  }

  flush(): RetrievalRun {
    if (!this.run) throw new Error('RunRecorder: call start() before flush()');
    return this.run;
  }
}
