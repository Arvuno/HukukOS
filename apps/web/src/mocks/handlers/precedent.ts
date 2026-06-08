import { http, HttpResponse } from 'msw';

export const samplePrecedentAnalysis = {
  precedents: [
    {
      id: 'p1', court: 'Yargıtay', chamber: '9. Hukuk Dairesi',
      decisionNumber: '2020/1234', caseNumber: '2019/5678',
      decisionDate: '2020-06-15', title: 'İşçilik alacağı davası',
      topic: 'Kıdem tazminatı', summary: 'Beş yıl çalışan işçiye kıdem tazminatı ödenmelidir.',
      matchedFacts: [{ text: 'İşçi 5 yıl çalıştı.', source: 'matter', overlapScore: 0.4 }],
      differences: [],
      relevanceScore: 0.72,
      relevanceBreakdown: { relevance: 0.7, authority: 0.8, freshness: 0.6, overlap: 0.12 },
      cautionFlags: [], narrativeExplanation: 'Sınırlı ilgi — tek başına yeterli değildir.',
      sourceUrl: 'https://example.com/yargitay/2020/1234',
    },
  ],
  grouped: { byChamber: { '9. Hukuk Dairesi': ['p1'] }, byTopic: { 'Kıdem tazminatı': ['p1'] } },
  agentConfidence: 0.6, caveats: [],
};

export const precedentHandlers = [
  http.post('*/v1/precedents/search', () =>
    HttpResponse.json({ items: [{ id: 'p1', kind: 'precedent', title: 'sample', score: 0.7 }], total: 1 }),
  ),
  http.post('*/v1/matters/:id/precedent-analysis', () =>
    HttpResponse.json({ runId: 'run-1', status: 'queued' }),
  ),
  http.post('*/v1/matters/:id/research-memo', () =>
    HttpResponse.json({ runId: 'run-2', status: 'queued' }),
  ),
  http.get('*/v1/matters/:id/precedents', () =>
    HttpResponse.json({ items: [] }),
  ),
  http.post('*/v1/matters/:id/precedents/attach', () =>
    HttpResponse.json({ matterId: 'm1', precedentId: 'p1', attachedAt: '2026-06-07T00:00:00Z' }),
  ),
  http.post('*/v1/matters/:id/precedents/:precedentId/feedback', () =>
    HttpResponse.json({ matterId: 'm1', precedentId: 'p1', useful: true, createdAt: '2026-06-07T00:00:00Z' }),
  ),
];
