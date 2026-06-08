import { CONFIDENCE_FLAGS, type ConfidenceFlag } from '../types/flags.js';

/**
 * Phrases that would overstate the binding force of a precedent in a
 * lawyer-facing UI. Defense in depth: the prompt also forbids these, but
 * we re-check at the engine boundary so a prompt regression is caught
 * deterministically and can fail the run.
 */
export const FORBIDDEN_NARRATIVE_PHRASES = [
  'kesin uygulanır',
  'kesinlikle uygulanır',
  'emsal teşkil eder',
  'doğrudan uygulanabilir',
  'uygulanması zorunludur',
  'bağlayıcıdır',
] as const;

export class NarrativeOverreachError extends Error {
  readonly code = 'NARRATIVE_OVERREACH';
  constructor(public readonly phrase: string, public readonly precedentId: string) {
    super(`Narrative contains forbidden phrase "${phrase}" for precedent ${precedentId}`);
    this.name = 'NarrativeOverreachError';
  }
}

export interface AnalyzedPrecedentForValidation {
  id: string;
  narrativeExplanation: string;
  relevanceScore: number;
  cautionFlags: string[];
}

export interface PrecedentAnalysisForValidation {
  precedents: AnalyzedPrecedentForValidation[];
}

const MAX_NARRATIVE_LENGTH = 500;

export function validateNarrative(analysis: PrecedentAnalysisForValidation): PrecedentAnalysisForValidation {
  for (const p of analysis.precedents) {
    if (p.narrativeExplanation.length > MAX_NARRATIVE_LENGTH) {
      throw new NarrativeOverreachError('length>500', p.id);
    }
    const lower = p.narrativeExplanation.toLowerCase();
    for (const phrase of FORBIDDEN_NARRATIVE_PHRASES) {
      if (lower.includes(phrase)) {
        throw new NarrativeOverreachError(phrase, p.id);
      }
    }
    if (!p.cautionFlags.every((f) => (CONFIDENCE_FLAGS as readonly string[]).includes(f))) {
      throw new NarrativeOverreachError('invalid-caution-flag', p.id);
    }
    if (p.relevanceScore < 0 || p.relevanceScore > 1) {
      throw new NarrativeOverreachError('relevance-out-of-range', p.id);
    }
  }
  return analysis;
}

// re-export ConfidenceFlag for downstream use
export type { ConfidenceFlag };
