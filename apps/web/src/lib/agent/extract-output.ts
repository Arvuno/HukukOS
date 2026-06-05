import type { AgentRunT } from '@/lib/api/schemas/agent-run';
import type { IntakeExtraction, MissingFieldsReport, MissingQuestion } from './types';

/**
 * Read the IntakeExtraction from an AgentRun's outputSnapshot.
 *
 * The engine emits an IntakeExtraction as the run's `outputSnapshot.value`
 * when the `intake` step finishes. The shape is open (typed as `unknown`
 * in the schema), so we defensively project to typed arrays and tolerate
 * missing fields — a partial extraction should still render, just empty.
 */
export function extractIntakeOutput(run: AgentRunT | undefined | null): IntakeExtraction | null {
  if (!run?.outputSnapshot) return null;
  const value = run.outputSnapshot.value as Partial<IntakeExtraction> | null | undefined;
  if (!value || typeof value !== 'object') return null;
  return {
    facts: Array.isArray(value.facts) ? value.facts : [],
    parties: Array.isArray(value.parties) ? value.parties : [],
    evidence: Array.isArray(value.evidence) ? value.evidence : [],
    summary: typeof value.summary === 'string' ? value.summary : undefined,
  };
}

/**
 * Read MissingQuestion[] from an AgentRun's outputSnapshot.
 *
 * The engine emits a MissingFieldsReport as the run's `outputSnapshot.value`
 * when the `missing` (clarify) step finishes. Returns [] when missing or
 * malformed.
 */
export function extractMissingQuestions(run: AgentRunT | undefined | null): MissingQuestion[] {
  if (!run?.outputSnapshot) return [];
  const value = run.outputSnapshot.value as Partial<MissingFieldsReport> | null | undefined;
  if (!value || typeof value !== 'object' || !Array.isArray(value.questions)) return [];
  return value.questions;
}
