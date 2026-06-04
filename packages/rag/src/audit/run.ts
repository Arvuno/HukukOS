import type { LegalDomain } from '@hukukos/legal-dsl';
import type { ConfidenceReport } from '../types/flags.js';
import type { RetrievalFilters } from '../api/types.js';

/**
 * Spec §7 — every retrieval call produces a `RetrievalRun` audit record.
 *
 * The run is the only place the pipeline stores mutable state. Once
 * `RunRecorder.flush()` returns, the record is treated as immutable and
 * serialised into the JSONB audit column.
 */

export type RetrievalApiKind =
  | 'search_legislation'
  | 'search_precedents'
  | 'retrieve_for_matter'
  | 'retrieve_for_petition_section';

export type RetrievalStage =
  | 'expand_query'
  | 'fts_search'
  | 'vector_search'
  | 'source_adapter_search'
  | 'precedent_search'
  | 'normalize'
  | 'rerank'
  | 'score_relevance'
  | 'score_authority'
  | 'score_freshness'
  | 'flag_confidence'
  | 'build_citations'
  | 'finalize';

export interface RetrievalRunStep {
  stage: RetrievalStage;
  ordinal: number;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  counts: { in: number; out: number; dropped: number };
  explanation: string;
  details?: Record<string, unknown>;
  notes?: Record<string, unknown>;
}

export interface RetrievalConfigSnapshot {
  weights: { relevance: number; authority: number; freshness: number };
  adapterIds: { fts: string; vector: string; reranker: string };
}

export interface RetrievalRun {
  runId: string;
  kind: RetrievalApiKind;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  query: {
    original: string;
    expanded: string[];
    domain?: LegalDomain;
    matterId?: string;
  };
  filters: RetrievalFilters;
  config: RetrievalConfigSnapshot;
  steps: RetrievalRunStep[];
  resultIds: number[];
  confidence: ConfidenceReport;
  heuristicsVersion: '1.0';
  summary: string;
}
