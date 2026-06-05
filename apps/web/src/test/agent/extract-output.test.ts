import { describe, it, expect } from 'vitest';
import { extractIntakeOutput, extractMissingQuestions } from '@/lib/agent/extract-output';
import type { AgentRunT } from '@/lib/api/schemas/agent-run';

const baseRun = (outputSnapshot: unknown): AgentRunT => ({
  id: 'r1',
  matterId: 'm1',
  persona: 'citizen_assistant',
  workflow: 'intake',
  status: 'succeeded',
  warnings: [],
  errors: [],
  confidence: 0.8,
  createdAt: '2026-06-05T10:00:00Z',
  updatedAt: '2026-06-05T10:00:05Z',
  steps: [],
  outputSnapshot: { capturedAt: '2026-06-05T10:00:05Z', value: outputSnapshot },
});

describe('extract-output', () => {
  describe('extractIntakeOutput', () => {
    it('returns null when run is undefined', () => {
      expect(extractIntakeOutput(undefined)).toBeNull();
    });

    it('returns null when run is null', () => {
      expect(extractIntakeOutput(null)).toBeNull();
    });

    it('returns null when run has no outputSnapshot', () => {
      expect(
        extractIntakeOutput({ ...baseRun(undefined), outputSnapshot: undefined }),
      ).toBeNull();
    });

    it('returns the extraction when outputSnapshot.value is an IntakeExtraction', () => {
      const extraction = {
        facts: [{ summary: 'Olay budur' }],
        parties: [],
        evidence: [],
      };
      expect(extractIntakeOutput(baseRun(extraction))).toEqual(extraction);
    });

    it('tolerates a partial extraction (missing arrays become empty)', () => {
      const result = extractIntakeOutput(baseRun({ summary: 'kısa' }));
      expect(result).toEqual({
        facts: [],
        parties: [],
        evidence: [],
        summary: 'kısa',
      });
    });

    it('returns null when outputSnapshot.value is not an object', () => {
      expect(extractIntakeOutput(baseRun('not-an-object'))).toBeNull();
    });
  });

  describe('extractMissingQuestions', () => {
    it('returns [] when run is undefined', () => {
      expect(extractMissingQuestions(undefined)).toEqual([]);
    });

    it('returns [] when run is null', () => {
      expect(extractMissingQuestions(null)).toEqual([]);
    });

    it('returns [] when outputSnapshot is missing', () => {
      expect(
        extractMissingQuestions({ ...baseRun(undefined), outputSnapshot: undefined }),
      ).toEqual([]);
    });

    it('returns the questions when outputSnapshot.value.questions is set', () => {
      const report = { questions: [{ prompt: 'Ne zaman?', key: 'q1' }] };
      expect(extractMissingQuestions(baseRun(report))).toEqual([
        { prompt: 'Ne zaman?', key: 'q1' },
      ]);
    });

    it('returns [] when value is missing the questions array', () => {
      expect(extractMissingQuestions(baseRun({ unrelated: true }))).toEqual([]);
    });
  });
});
