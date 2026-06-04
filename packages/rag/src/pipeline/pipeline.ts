/**
 * Minimal logger surface used by the pipeline. We intentionally avoid a
 * hard dependency on pino (or any concrete logger) so callers can pass
 * any object that quacks like one.
 */
export interface Logger {
  info(obj: unknown, msg?: string): void;
  warn(obj: unknown, msg?: string): void;
  error(obj: unknown, msg?: string): void;
  debug(obj: unknown, msg?: string): void;
}
import type { EmbeddingProvider } from '../embedding.js';
import type { LegalSourceRegistry } from '@hukukos/legal-sources';
import type { FullTextSearchAdapter } from '../adapters/full-text/types.js';
import type { FullTextHit } from '../adapters/full-text/types.js';
import type { VectorSearchAdapter } from '../adapters/vector/types.js';
import type { RerankerAdapter } from '../adapters/reranker/types.js';
import type { Clock } from '../clock.js';
import { COMPOSITE_WEIGHTS } from '../scoring/composite.js';

export type CompositeWeights = typeof COMPOSITE_WEIGHTS;
import type { LegalDomain } from '@hukukos/legal-dsl';
import type { RetrievalFilters } from '../api/types.js';
import type { RetrievalResultRow } from '../types/result.js';
import { RunRecorder } from '../audit/recorder.js';
import type { RetrievalApiKind, RetrievalRun } from '../audit/run.js';
import { normalizeLegislation, normalizePrecedent } from './normalize.js';
import { scoreCandidate } from './score.js';
import { evaluateRowFlags, evaluateRunFlags } from './flags.js';
import type { PrecedentRow } from '../repositories/precedent.repository.js';

export interface PipelineDeps {
  fts: FullTextSearchAdapter;
  vector: VectorSearchAdapter;
  reranker: RerankerAdapter;
  legalSourceRegistry: LegalSourceRegistry;
  embedding: EmbeddingProvider;
  clock: Clock;
  logger: Logger;
  config: { weights: CompositeWeights; includeLiveSourceAdapter?: boolean };
}

export interface PipelineInput {
  kind: RetrievalApiKind;
  query: { original: string; expanded?: string[]; domain?: LegalDomain; matterId?: string };
  filters: RetrievalFilters;
  precedentRows?: PrecedentRow[];
  matterLegalSourceIds?: Set<string>;
  matterPrecedentIds?: Set<string>;
}

export interface PipelineOutput {
  rows: RetrievalResultRow[];
  run: RetrievalRun;
}

export async function runPipeline(input: PipelineInput, deps: PipelineDeps): Promise<PipelineOutput> {
  const recorder = new RunRecorder(deps.clock, input.kind);
  const expanded = input.query.expanded ?? [input.query.original];
  const config = {
    weights: deps.config.weights,
    adapterIds: {
      fts: deps.fts.id,
      vector: deps.vector.id,
      reranker: deps.reranker.id,
    },
  };
  recorder.start({ original: input.query.original, expanded, domain: input.query.domain, matterId: input.query.matterId }, input.filters, config);

  // 1. FTS — union across original + all expanded terms.
  // The expansion produces short substring-friendly terms (e.g. "iys",
  // "ticari ileti") that match more documents than the raw query.
  const ftsIn = {
    limit: input.filters.limit ?? 10,
    sourceIds: input.filters.sourceIds,
    documentKind: input.filters.documentKind,
    publishedAfter: input.filters.dateFrom,
  };
  const ftsHits: FullTextHit[] = [];
  const ftsSeen = new Set<string>();
  for (const q of [input.query.original, ...expanded.slice(1)]) {
    const r = await deps.fts.search({ ...ftsIn, query: q });
    if (!r.ok) continue;
    for (const h of r.value) {
      if (!ftsSeen.has(h.chunkId)) {
        ftsSeen.add(h.chunkId);
        ftsHits.push(h);
      }
    }
  }
  await recorder.record('fts_search', { in: expanded.length, out: ftsHits.length, dropped: 0 }, `FTS returned ${ftsHits.length} hits`, { adapterId: deps.fts.id });

  // 2. Vector
  const emb = await deps.embedding.embed(input.query.original);
  const vecRes = await deps.vector.search({ vector: emb, limit: input.filters.limit ?? 10, sourceIds: input.filters.sourceIds, documentKind: input.filters.documentKind });
  const vecHits = vecRes.ok ? vecRes.value : [];
  await recorder.record('vector_search', { in: 1, out: vecHits.length, dropped: 0 }, `Vector returned ${vecHits.length} hits`, { adapterId: deps.vector.id });

  // 3. Source adapter (optional)
  const sourceHits: typeof ftsHits = [];
  if (deps.config.includeLiveSourceAdapter) {
    for (const s of deps.legalSourceRegistry.list()) {
      const r = await s.search(input.query.original, { limit: input.filters.limit ?? 10 });
      if (r.ok) for (const p of r.value) {
        sourceHits.push({
          sourceId: s.id,
          documentId: '',
          chunkId: p.sourceId,
          score: p.score ?? 0.5,
          text: p.quote,
          headingPath: [],
          sourceMeta: { isActive: true },
        });
      }
    }
  }
  await recorder.record('source_adapter_search', { in: 1, out: sourceHits.length, dropped: 0 }, `Source adapter returned ${sourceHits.length} hits`);

  // 4. Normalize
  let candidates = normalizeLegislation(ftsHits, vecHits);
  if (sourceHits.length > 0) candidates = candidates.concat(normalizeLegislation(sourceHits, []));
  for (const p of input.precedentRows ?? []) candidates.push(normalizePrecedent(p));
  await recorder.record('normalize', { in: ftsHits.length + vecHits.length, out: candidates.length, dropped: 0 }, `Normalized to ${candidates.length} candidates`);

  // 5. Rerank
  const rr = await deps.reranker.rerank({ query: input.query.original, candidates });
  const reranked = rr.ok ? rr.value.reranked : candidates;
  const rerankerConfidence = rr.ok ? rr.value.confidence : 0.5;
  await recorder.record('rerank', { in: candidates.length, out: reranked.length, dropped: 0 }, `Reranker ordered ${reranked.length} candidates with confidence ${rerankerConfidence}`);

  // 6. Score
  const now = deps.clock.now();
  const rows: RetrievalResultRow[] = reranked.map((c, i) => {
    const r = scoreCandidate(c, {
      matterLegalSourceIds: input.matterLegalSourceIds ?? new Set(),
      matterPrecedentIds: input.matterPrecedentIds ?? new Set(),
      rerankerConfidence,
      clock: deps.clock,
      ordinal: i,
    });
    r.flags = evaluateRowFlags(c, now);
    return r;
  });
  await recorder.record('score_relevance', { in: reranked.length, out: rows.length, dropped: 0 }, 'Scored all candidates');

  // 7. Sort by compositeScore desc and cap to limit
  rows.sort((a, b) => b.compositeScore - a.compositeScore);
  const limit = input.filters.limit ?? 10;
  const capped = rows.slice(0, limit).map((r, i) => ({ ...r, ordinal: i }));
  await recorder.record('finalize', { in: rows.length, out: capped.length, dropped: rows.length - capped.length }, `Capped to ${capped.length} rows`);

  // 8. Confidence report (run-level)
  const confidence = evaluateRunFlags({ rows: capped, matterDomain: input.query.domain, precedentCount: input.precedentRows?.length ?? 0 });

  recorder.finish(confidence, capped.map((r) => r.ordinal), `${capped.length} rows, ${confidence.flags.length} flags`);

  return { rows: capped, run: recorder.flush() };
}

export { COMPOSITE_WEIGHTS };
