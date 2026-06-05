import type { AgentRunT, AgentStepT } from '@/lib/api/schemas/agent-run';

const step = (id: string, type: AgentStepT['type'], name: string, summary: string, idx: number): AgentStepT => ({
  id,
  type,
  status: idx === 0 ? 'running' : 'pending',
  name,
  summary,
  promptForUser: type === 'checklist' ? 'Eksik bilgi var mı kontrol edin.' : undefined,
});

export const initialSteps: AgentStepT[] = [
  step('s1', 'intake', 'Bilgi alma', 'Vatandaşın anlattığı olayları yapılandırılmış alanlara ayırıyoruz.', 0),
  step('s2', 'classify', 'Sınıflandırma', 'Hukuki alanı ve uygun iş akışını belirliyoruz.', 1),
  step('s3', 'retrieve_sources', 'Kaynak tarama', 'İlgili mevzuat ve içtihatları getiriyoruz.', 2),
  step('s4', 'checklist', 'Eksik bilgi kontrolü', 'Taslak için gerekli tüm bilgilerin toplandığını doğruluyoruz.', 3),
  step('s5', 'draft', 'Taslak oluşturma', 'Dilekçe bölümlerini üretiyoruz.', 4),
  step('s6', 'review_citations', 'Alıntı doğrulama', 'Her hukuki iddianın bir kaynağa bağlı olduğunu kontrol ediyoruz.', 5),
  step('s7', 'finalize', 'Sonuçlandırma', 'Taslağı son biçimine getirip kullanıma hazırlıyoruz.', 6),
];

export const agentRunFixtures: AgentRunT[] = [
  {
    id: 'run_01HWIS',
    matterId: 'mat_01HWIS_AKDI',
    status: 'running',
    steps: structuredClone(initialSteps),
    startedAt: '2026-06-05T09:00:00.000+03:00',
  },
  {
    id: 'run_01KIRA',
    matterId: 'mat_01KIRA_TAHLIYE',
    status: 'complete',
    steps: initialSteps.map((s, i) => ({
      ...s,
      status: 'complete' as const,
      startedAt: '2026-06-03T09:00:00.000+03:00',
      completedAt: '2026-06-03T09:01:00.000+03:00',
      durationMs: 1000 * (i + 1),
    })),
    startedAt: '2026-06-03T09:00:00.000+03:00',
    completedAt: '2026-06-03T09:01:08.000+03:00',
  },
];
