import type { AgentRunT, AgentStepT, StepKindT } from '@/lib/api/schemas/agent-run';

const now = '2026-06-05T09:00:00.000+03:00';

const step = (
  id: string,
  kind: StepKindT,
  label: string,
  idx: number,
  status: AgentStepT['status'] = 'pending',
): AgentStepT => ({
  id,
  index: idx,
  kind,
  label,
  status,
  startedAt: now,
  finishedAt:
    status === 'succeeded' ? new Date(new Date(now).getTime() + 1500).toISOString() : undefined,
  durationMs: status === 'succeeded' ? 1500 : undefined,
  tags: [`phase:${kind}`],
  warnings: [],
  confidence: 0.7,
});

export const initialSteps: AgentStepT[] = [
  step('s1', 'intake', 'Bilgi alma', 0, 'running'),
  step('s2', 'classify', 'Sınıflandırma', 1),
  step('s3', 'evidence_check', 'Delil kontrolü', 2),
  step('s4', 'retrieve', 'Kaynak tarama', 3),
  step('s5', 'draft', 'Taslak oluşturma', 4),
  step('s6', 'validate', 'Hukuki doğrulama', 5),
];

// Full intake → clarify → classify → evidence_check → retrieve → draft → validate
// scripted E2E run used for demo + tests.
const e2eSteps: AgentStepT[] = [
  step('e1', 'intake', 'Bilgi alma', 0, 'succeeded'),
  step('e2', 'clarify', 'Eksik bilgi tespiti', 1, 'succeeded'),
  step('e3', 'classify', 'Sınıflandırma', 2, 'succeeded'),
  step('e4', 'evidence_check', 'Delil kontrolü', 3, 'succeeded'),
  step('e5', 'retrieve', 'Mevzuat/içtihat tarama', 4, 'succeeded'),
  step('e6', 'draft', 'Taslak oluşturma', 5, 'succeeded'),
  step('e7', 'validate', 'Hukuki doğrulama', 6, 'succeeded'),
];

export const agentRunFixtures: AgentRunT[] = [
  {
    id: 'run_01HWIS',
    matterId: 'mat_01HWIS_AKDI',
    persona: 'lawyer_co_pilot',
    workflow: 'is-akdi-feshi',
    status: 'running',
    warnings: [],
    errors: [],
    confidence: 0.7,
    createdAt: now,
    startedAt: now,
    updatedAt: now,
    steps: structuredClone(initialSteps),
  },
  {
    id: 'run_01KIRA',
    matterId: 'mat_01KIRA_TAHLIYE',
    persona: 'lawyer_co_pilot',
    workflow: 'kira-tahliye',
    status: 'succeeded',
    warnings: [],
    errors: [],
    confidence: 0.92,
    createdAt: '2026-06-03T09:00:00.000+03:00',
    startedAt: '2026-06-03T09:00:00.000+03:00',
    finishedAt: '2026-06-03T09:01:08.000+03:00',
    updatedAt: '2026-06-03T09:01:08.000+03:00',
    steps: initialSteps.map((s, i) => ({
      ...s,
      status: 'succeeded' as const,
      startedAt: '2026-06-03T09:00:00.000+03:00',
      finishedAt: new Date(
        new Date('2026-06-03T09:00:00.000+03:00').getTime() + 1000 * (i + 1),
      ).toISOString(),
      durationMs: 1000 * (i + 1),
    })),
  },
  {
    id: 'run_e2e_demo',
    matterId: 'mat_01HWIS_AKDI',
    persona: 'citizen_assistant',
    workflow: 'citizen-story-e2e',
    status: 'succeeded',
    warnings: [],
    errors: [],
    confidence: 0.95,
    createdAt: '2026-06-01T08:00:00.000+03:00',
    startedAt: '2026-06-01T08:00:00.000+03:00',
    finishedAt: '2026-06-01T08:00:35.000+03:00',
    updatedAt: '2026-06-01T08:00:35.000+03:00',
    steps: e2eSteps,
  },
];
