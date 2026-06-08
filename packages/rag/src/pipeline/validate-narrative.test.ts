import { describe, it, expect } from 'vitest';
import {
  validateNarrative, NarrativeOverreachError, FORBIDDEN_NARRATIVE_PHRASES,
  type PrecedentAnalysisForValidation,
} from './validate-narrative';

const base: PrecedentAnalysisForValidation = {
  precedents: [
    {
      id: 'p1',
      narrativeExplanation: 'Bu karar, mevcut işe sınırlı ölçüde ışık tutmaktadır.',
      relevanceScore: 0.42,
      cautionFlags: ['outdated_source'],
    },
  ],
};

describe('validateNarrative', () => {
  it('passes a clean narrative', () => {
    expect(() => validateNarrative(base)).not.toThrow();
  });

  it('throws on forbidden phrase "kesin uygulanır"', () => {
    const dirty = {
      precedents: [
        { ...base.precedents[0]!, narrativeExplanation: 'Bu karar kesin uygulanır.' },
      ],
    };
    expect(() => validateNarrative(dirty)).toThrow(NarrativeOverreachError);
  });

  it('throws on forbidden phrase "emsal teşkil eder"', () => {
    const dirty = {
      precedents: [
        { ...base.precedents[0]!, narrativeExplanation: 'Emsal teşkil eder biçimde uygulanmalıdır.' },
      ],
    };
    expect(() => validateNarrative(dirty)).toThrow(NarrativeOverreachError);
  });

  it('throws when narrative exceeds 500 chars', () => {
    const long = {
      precedents: [
        { ...base.precedents[0]!, narrativeExplanation: 'a'.repeat(501) },
      ],
    };
    expect(() => validateNarrative(long)).toThrow(NarrativeOverreachError);
  });

  it('throws on invalid caution flag', () => {
    const bad = {
      precedents: [
        { ...base.precedents[0]!, cautionFlags: ['made_up_flag' as never] },
      ],
    };
    expect(() => validateNarrative(bad)).toThrow(NarrativeOverreachError);
  });

  it('exposes FORBIDDEN_NARRATIVE_PHRASES as a stable constant', () => {
    expect(FORBIDDEN_NARRATIVE_PHRASES).toContain('kesin uygulanır');
    expect(FORBIDDEN_NARRATIVE_PHRASES).toContain('emsal teşkil eder');
  });
});
