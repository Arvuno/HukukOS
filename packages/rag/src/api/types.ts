import type { LegalDomain } from '@hukukos/legal-dsl';
import type { RetrievalRun } from '../audit/run.js';
import type { ConfidenceReport } from '../types/flags.js';
import type { RetrievalResultRow } from '../types/result.js';
import { COMPOSITE_WEIGHTS } from '../scoring/composite.js';
export type CompositeWeights = typeof COMPOSITE_WEIGHTS;

export interface RetrievalFilters {
  sourceIds?: string[];
  documentKind?: 'statute' | 'regulation' | 'decision' | 'guidance' | 'any';
  court?: string;
  chamber?: string;
  dateFrom?: string;
  dateTo?: string;
  domain?: LegalDomain;
  limit?: number;
  includeLiveSourceAdapter?: boolean;
  weights?: CompositeWeights;
}

export interface RetrievalApiResult {
  run: RetrievalRun;
  rows: RetrievalResultRow[];
  confidence: ConfidenceReport;
}

// CompositeWeights already exported above.
