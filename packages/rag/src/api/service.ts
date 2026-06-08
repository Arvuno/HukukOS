import type { Logger } from '../pipeline/pipeline.js';
import type { EmbeddingProvider } from '../embedding.js';
import type { LegalSourceRegistry } from '@hukukos/legal-sources';
import type { FullTextSearchAdapter } from '../adapters/full-text/types.js';
import type { VectorSearchAdapter } from '../adapters/vector/types.js';
import type { RerankerAdapter } from '../adapters/reranker/types.js';
import type { LegalSourceRepository } from '../repositories/legal-source.repository.js';
import type { PrecedentRepository } from '../repositories/precedent.repository.js';
import type { Clock } from '../clock.js';
import type { LegalMatter } from '@hukukos/legal-dsl';
import { COMPOSITE_WEIGHTS } from '../scoring/composite.js';
import type { CompositeWeights } from './types.js';
import { expandQuery } from '../expansion/expand-query.js';
import { runPipeline } from '../pipeline/pipeline.js';
import type { RetrievalApiResult, RetrievalFilters } from './types.js';
import { buildCitations, type BuildCitationsResult } from '../pipeline/cite.js';
import type { RetrievalResultRow } from '../types/result.js';
import type { RetrievalRun, RetrievalRunStep } from '../audit/run.js';
import { formatFlag as formatFlagTr } from '../audit/explain.tr.js';
import { formatFlag as formatFlagEn } from '../audit/explain.en.js';
import {
  groupPrecedents,
  type GroupablePrecedent,
  type GroupedPrecedents,
} from '../pipeline/group-precedents.js';
import {
  compareToMatter,
  type MatterFacts,
  type ComparablePrecedent,
  type ComparedPrecedent,
} from '../pipeline/compare-to-matter.js';

export interface RetrievalDeps {
  fts: FullTextSearchAdapter;
  vector: VectorSearchAdapter;
  reranker: RerankerAdapter;
  sources: LegalSourceRepository;
  precedents: PrecedentRepository;
  legalSourceRegistry: LegalSourceRegistry;
  embedding: EmbeddingProvider;
  clock: Clock;
  logger: Logger;
  config: { weights?: CompositeWeights; includeLiveSourceAdapter?: boolean };
}

export interface ExplainOptions {
  language?: 'tr' | 'en';
}

export interface ExplainOutput {
  summary: string;
  steps: RetrievalRunStep[];
  reasoning: string;
  warnings: string[];
}

export class RetrievalService {
  constructor(private readonly deps: RetrievalDeps) {}

  async searchLegislation(query: string, filters: RetrievalFilters = {}): Promise<{ ok: true; value: RetrievalApiResult } | { ok: false; error: Error }> {
    const expanded = expandQuery({ query });
    const result = await runPipeline(
      { kind: 'search_legislation', query: { original: query, expanded: expanded.terms }, filters },
      this.depsWithWeights(filters),
    );
    return { ok: true, value: { run: result.run, rows: result.rows, confidence: result.run.confidence } };
  }

  async searchPrecedents(query: string, filters: RetrievalFilters = {}): Promise<{ ok: true; value: RetrievalApiResult } | { ok: false; error: Error }> {
    const precRes = await this.deps.precedents.search({
      query,
      court: filters.court,
      dateFrom: filters.dateFrom ? new Date(filters.dateFrom) : undefined,
      dateTo: filters.dateTo ? new Date(filters.dateTo) : undefined,
      limit: filters.limit,
    });
    const precedentRows = precRes.ok ? precRes.value : [];
    const result = await runPipeline(
      { kind: 'search_precedents', query: { original: query, expanded: [query] }, filters, precedentRows },
      this.depsWithWeights(filters),
    );
    return { ok: true, value: { run: result.run, rows: result.rows, confidence: result.run.confidence } };
  }

  async retrieveForMatter(matter: LegalMatter, options: { filters?: RetrievalFilters; sections?: string[] } = {}): Promise<{ ok: true; value: RetrievalApiResult } | { ok: false; error: Error }> {
    const query = buildMatterQuery(matter);
    const expanded = expandQuery({ query, matter });
    const matterSourceIds = new Set<string>();
    for (const s of matter.legalSources ?? []) matterSourceIds.add((s as { id?: string }).id ?? s.label);
    const matterPrecedentIds = new Set((matter.precedents ?? []).map((p) => p.id));
    const result = await runPipeline(
      {
        kind: 'retrieve_for_matter',
        query: { original: query, expanded: expanded.terms, domain: matter.primaryDomain, matterId: matter.id },
        filters: { ...(options.filters ?? {}), domain: matter.primaryDomain },
        matterLegalSourceIds: matterSourceIds,
        matterPrecedentIds,
      },
      this.depsWithWeights(options.filters ?? {}),
    );
    return { ok: true, value: { run: result.run, rows: result.rows, confidence: result.run.confidence } };
  }

  async retrieveForPetitionSection(sectionIntent: string, matter: LegalMatter, filters: RetrievalFilters = {}): Promise<{ ok: true; value: RetrievalApiResult } | { ok: false; error: Error }> {
    const baseQuery = buildMatterQuery(matter);
    const query = `${sectionIntent} ${baseQuery}`.trim();
    const expanded = expandQuery({ query, matter });
    const result = await runPipeline(
      { kind: 'retrieve_for_petition_section', query: { original: query, expanded: expanded.terms, domain: matter.primaryDomain, matterId: matter.id }, filters: { ...filters, domain: matter.primaryDomain } },
      this.depsWithWeights(filters),
    );
    return { ok: true, value: { run: result.run, rows: result.rows, confidence: result.run.confidence } };
  }

  buildCitations(rows: RetrievalResultRow[], options?: { includeUnofficial?: boolean; minCompositeScore?: number }): BuildCitationsResult {
    return buildCitations(rows, options);
  }

  /**
   * Group a list of retrieval result rows by chamber and topic.
   * Returns a pure data structure safe to bind into a PrecedentAnalysis.
   */
  groupByChamberAndTopic(rows: RetrievalResultRow[]): GroupedPrecedents {
    const items: GroupablePrecedent[] = rows
      .filter((r) => r.kind === 'precedent')
      .map((r) => ({
        id: r.precedentId ?? r.sourceId,
        chamber: r.chamber,
        topic: r.officialIdentifier ?? r.title, // topic fallback to identifier
      }));
    return groupPrecedents(items);
  }

  /**
   * Compare precedent rows to a matter's facts (deterministic Jaccard overlap).
   * Returns a per-precedent ComparedPrecedent array.
   */
  compareToMatter(
    rows: RetrievalResultRow[],
    matter: MatterFacts,
  ): ComparedPrecedent[] {
    const items: ComparablePrecedent[] = rows
      .filter((r) => r.kind === 'precedent')
      .map((r) => ({
        id: r.precedentId ?? r.sourceId,
        summary: r.matchedText,
        compositeScore: r.compositeScore,
        flags: r.flags as unknown as string[],
      }));
    return compareToMatter(items, matter);
  }

  explainRetrieval(run: RetrievalRun, options: ExplainOptions = {}): ExplainOutput {
    const lang = options.language ?? 'tr';
    const formatFlag = lang === 'en' ? formatFlagEn : formatFlagTr;
    const rowCount = run.resultIds.length;
    const summary = lang === 'en'
      ? `${rowCount} results; ${run.confidence.flags.length} warning(s). Overall confidence: ${(run.confidence.confidenceScore * 100).toFixed(0)}%.`
      : `${rowCount} sonuç; ${run.confidence.flags.length} uyarı. Genel güven: %${(run.confidence.confidenceScore * 100).toFixed(0)}.`;
    const warnings = run.confidence.flags.map((f) => formatFlag(f, run.confidence.evidence[f]));
    const reasoning = run.steps.map((s) => `[${s.stage}] ${s.explanation}`).join(' ');
    return { summary, steps: run.steps, reasoning, warnings };
  }

  private depsWithWeights(filters: RetrievalFilters): Parameters<typeof runPipeline>[1] {
    return {
      fts: this.deps.fts,
      vector: this.deps.vector,
      reranker: this.deps.reranker,
      legalSourceRegistry: this.deps.legalSourceRegistry,
      embedding: this.deps.embedding,
      clock: this.deps.clock,
      logger: this.deps.logger,
      config: {
        weights: filters.weights ?? this.deps.config.weights ?? COMPOSITE_WEIGHTS,
        includeLiveSourceAdapter: filters.includeLiveSourceAdapter ?? this.deps.config.includeLiveSourceAdapter ?? false,
      },
    };
  }
}

function buildMatterQuery(matter: LegalMatter): string {
  const parts: string[] = [];
  const intake = (matter as { intake?: { summary?: string; rawInput?: string } }).intake;
  if (intake?.summary) parts.push(intake.summary);
  for (const c of matter.claims ?? []) parts.push((c as { summary?: string }).summary ?? c.kind);
  for (const s of matter.legalSources ?? []) if (s.label) parts.push(s.label);
  for (const p of matter.precedents ?? []) if (p.label) parts.push(p.label);
  return parts.join(' ').trim() || intake?.rawInput || matter.id;
}
