import { describe, it, expect } from 'vitest';
import {
  PrecedentAnalysisWorkflow,
  PrecedentAnalysisSchema,
} from './precedent-analysis.js';
import type { LlmStepDefinition } from '../workflow.js';

describe('precedent-analysis workflow', () => {
  it('has the expected id, personas, and step count', () => {
    expect(PrecedentAnalysisWorkflow.id).toBe('precedent-analysis');
    expect(PrecedentAnalysisWorkflow.personas).toContain('lawyer_co_pilot');
    expect(PrecedentAnalysisWorkflow.personas).toContain('precedent_analyst');
    expect(PrecedentAnalysisWorkflow.steps).toHaveLength(6);
  });

  it('exposes the anti-overstatement prompt and forbids overreach in tests', () => {
    const explainStep = PrecedentAnalysisWorkflow.steps[3];
    expect(explainStep).toBeDefined();
    expect(explainStep).toMatchObject({ invoke: 'llm' });
    const system = (explainStep as LlmStepDefinition).system ?? '';
    expect(system).toMatch(/kesin uygulanır/);
    expect(system).toMatch(/emsal teşkil eder/);
  });

  it('PrecedentAnalysisSchema rejects unknown caution flags', () => {
    const bad = {
      precedents: [{
        id: 'p1', court: 'Yargıtay', decisionNumber: '123', decisionDate: '2020-01-01',
        title: 't', topic: 't', summary: 's',
        matchedFacts: [], differences: [],
        relevanceScore: 0.5,
        relevanceBreakdown: { relevance: 0.5, authority: 0.5, freshness: 0.5, overlap: 0 },
        cautionFlags: ['made_up_flag'],
        narrativeExplanation: 'ok',
      }],
      grouped: { byChamber: {}, byTopic: {} },
      agentConfidence: 0.5,
    };
    const r = PrecedentAnalysisSchema.safeParse(bad);
    expect(r.success).toBe(false);
  });

  it('PrecedentAnalysisSchema accepts a clean analysis', () => {
    const good = {
      precedents: [{
        id: 'p1', court: 'Yargıtay', decisionNumber: '123', decisionDate: '2020-01-01',
        title: 't', topic: 't', summary: 's',
        matchedFacts: [{ text: 'x', source: 'matter', overlapScore: 0.3 }],
        differences: [],
        relevanceScore: 0.5,
        relevanceBreakdown: { relevance: 0.5, authority: 0.5, freshness: 0.5, overlap: 0.1 },
        cautionFlags: ['outdated_source'],
        narrativeExplanation: 'Sınırlı ilgi.',
      }],
      grouped: { byChamber: { '9. HD': ['p1'] }, byTopic: { t: ['p1'] } },
      agentConfidence: 0.5,
    };
    expect(PrecedentAnalysisSchema.safeParse(good).success).toBe(true);
  });

  it('validate step has postProcess: validate-narrative', () => {
    const validateStep = PrecedentAnalysisWorkflow.steps[4];
    expect(validateStep).toBeDefined();
    expect(validateStep).toMatchObject({
      invoke: 'finalize',
      postProcess: 'validate-narrative',
    });
  });
});
