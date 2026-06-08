// Legacy surface — preserved for back-compat with agent-engine.
export * from './embedding.js';
export * from './vector-store.js';
export * from './retriever.js';

// New RAG core.
export * from './clock.js';
export * from './types/flags.js';
export * from './types/citation.js';
export * from './types/result.js';
export * from './retrieval-candidate.js';
export * from './expansion/term-map.js';
export * from './expansion/expand-query.js';
export * from './scoring/relevance.js';
export * from './scoring/authority.js';
export * from './scoring/freshness.js';
export * from './scoring/composite.js';
export * from './audit/run.js';
export * from './audit/recorder.js';
// explain.tr.js and explain.en.js both export `formatFlag` — re-export each under an explicit alias.
export { formatFlag as formatFlagTr } from './audit/explain.tr.js';
export { formatFlag as formatFlagEn } from './audit/explain.en.js';
export * from './adapters/full-text/types.js';
export * from './adapters/full-text/in-memory.js';
export * from './adapters/vector/types.js';
export * from './adapters/vector/mock.js';
export * from './adapters/reranker/types.js';
export * from './adapters/reranker/mock.js';
export * from './repositories/legal-source.repository.js';
export * from './repositories/precedent.repository.js';
export * from './pipeline/cite.js';
export * from './pipeline/flags.js';
export * from './pipeline/normalize.js';
export * from './pipeline/score.js';
export * from './pipeline/group-precedents.js';
export * from './pipeline/compare-to-matter.js';
export * from './pipeline/validate-narrative.js';
// pipeline.js re-exports COMPOSITE_WEIGHTS, and api/types.ts defines CompositeWeights as a type alias.
// Both `export *` collide on the value `COMPOSITE_WEIGHTS` only if already exported elsewhere.
// Use named re-export to be explicit and avoid duplicates.
export { runPipeline } from './pipeline/pipeline.js';
export type { Logger, PipelineDeps, PipelineInput, PipelineOutput, CompositeWeights } from './pipeline/pipeline.js';
export * from './api/types.js';
export * from './api/service.js';
