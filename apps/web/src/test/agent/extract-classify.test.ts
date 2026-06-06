import { describe, it, expect } from 'vitest';
import { extractClassification, extractEvidenceChecklist, hasClassification } from '@/lib/agent/extract-classify';
import type { AgentRunT } from '@/lib/api/schemas/agent-run';

const baseRun: AgentRunT = {
  id: 'r1',
  matterId: 'm1',
  persona: 'citizen_assistant',
  workflow: 'citizen-story',
  status: 'succeeded',
  warnings: [],
  errors: [],
  confidence: 0.8,
  createdAt: '2026-06-06T10:00:00.000Z',
  updatedAt: '2026-06-06T10:00:01.000Z',
  steps: [],
};

describe('extractClassification', () => {
  it('returns empty suggestion when run is null', () => {
    const s = extractClassification(null);
    expect(s.authorities).toEqual([]);
  });

  it('returns empty suggestion when run has no outputSnapshot', () => {
    const s = extractClassification(baseRun);
    expect(s.authorities).toEqual([]);
  });

  it('projects a well-formed engine payload', () => {
    const run: AgentRunT = {
      ...baseRun,
      outputSnapshot: {
        capturedAt: '2026-06-06T10:00:00.000Z',
        value: {
          primaryDomain: 'is_hukuku',
          workflowType: 'dava',
          agentConfidence: 0.82,
          authorities: [
            { name: 'İş Mahkemesi', kind: 'court', confidence: 0.9, rationale: 'r1' },
            { name: 'BAM', kind: 'court', confidence: 0.6 },
          ],
        },
      },
    };
    const s = extractClassification(run);
    expect(s.primaryDomain).toBe('is_hukuku');
    expect(s.workflowType).toBe('dava');
    expect(s.agentConfidence).toBe(0.82);
    expect(s.authorities).toHaveLength(2);
    expect(s.authorities[0]!.name).toBe('İş Mahkemesi');
    expect(s.authorities[1]!.confidence).toBe(0.6);
  });

  it('tolerates missing fields and clamps confidence', () => {
    const run: AgentRunT = {
      ...baseRun,
      outputSnapshot: {
        capturedAt: '2026-06-06T10:00:00.000Z',
        value: {
          authorities: [{ name: 'X', kind: 'court', confidence: 1.7 }],
        },
      },
    };
    const s = extractClassification(run);
    expect(s.authorities[0]!.confidence).toBe(0.5); // out-of-range → default
    expect(s.authorities[0]!.rationale).toBeUndefined();
  });

  it('hasClassification detects presence', () => {
    expect(hasClassification({ authorities: [] })).toBe(false);
    expect(hasClassification({ authorities: [], primaryDomain: 'is' })).toBe(true);
    expect(hasClassification({ authorities: [{ name: 'X', kind: 'court', confidence: 0.5 }] })).toBe(true);
  });
});

describe('extractEvidenceChecklist', () => {
  it('returns [] when no outputSnapshot', () => {
    expect(extractEvidenceChecklist(baseRun)).toEqual([]);
  });

  it('clamps priority into 0..100 and tolerates bad rows', () => {
    const run: AgentRunT = {
      ...baseRun,
      outputSnapshot: {
        capturedAt: '2026-06-06T10:00:00.000Z',
        value: {
          evidenceChecklist: [
            { label: 'OK', priority: 50 },
            { label: 'Over', priority: 200 },
            { label: 'No priority', rationale: 'r' },
            null,
          ],
        },
      },
    };
    const list = extractEvidenceChecklist(run);
    expect(list).toHaveLength(3);
    expect(list[1]!.priority).toBe(100);
    expect(list[2]!.priority).toBe(0);
    expect(list[2]!.rationale).toBe('r');
  });
});
