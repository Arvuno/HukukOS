import { describe, it, expect } from 'vitest';
import {
  ResearchMemoWorkflow,
  ResearchMemoSchema,
} from './research-memo.js';
import type { LlmStepDefinition } from '../workflow.js';

describe('research-memo workflow', () => {
  it('has the expected id and personas', () => {
    expect(ResearchMemoWorkflow.id).toBe('research-memo');
    expect(ResearchMemoWorkflow.personas).toEqual(['lawyer_co_pilot']);
    expect(ResearchMemoWorkflow.steps).toHaveLength(3);
  });

  it('uses gather-attached-precedents as the first tool', () => {
    const gather = ResearchMemoWorkflow.steps[0];
    expect(gather).toBeDefined();
    if (gather && gather.invoke === 'tool') {
      expect(gather.tool).toBe('gather-attached-precedents');
    }
  });

  it('produces 6 sections in the LLM output schema', () => {
    const step = ResearchMemoWorkflow.steps[1] as LlmStepDefinition;
    expect(step.invoke).toBe('llm');
    const sample = {
      title: 'memo', generatedAt: '2026-06-08', agentConfidence: 0.5,
      sections: [
        { title: 'Olay Özeti', body: 'x', citedPrecedentIds: [] },
        { title: 'Hukuki Sorun', body: 'x', citedPrecedentIds: [] },
        { title: 'Uygulanacak İçtihatlar', body: 'x', citedPrecedentIds: ['p1'] },
        { title: 'Karşıt Görüşler', body: 'x', citedPrecedentIds: [] },
        { title: 'Eksik Bilgi / Netleştirilmesi Gerekenler', body: 'x', citedPrecedentIds: [] },
        { title: 'Sonuç ve Öneri', body: 'x', citedPrecedentIds: [] },
      ],
    };
    expect(ResearchMemoSchema.safeParse(sample).success).toBe(true);
  });

  it('ResearchMemoSchema rejects more than 6 sections', () => {
    const sevenSections = Array.from({ length: 7 }, () => ({
      title: 'Olay Özeti' as const,
      body: 'x',
      citedPrecedentIds: [] as string[],
    }));
    const sample = {
      title: 'memo', generatedAt: '2026-06-08', agentConfidence: 0.5,
      sections: sevenSections,
    };
    expect(ResearchMemoSchema.safeParse(sample).success).toBe(false);
  });
});
