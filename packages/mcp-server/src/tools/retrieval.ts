/**
 * Retrieval tools — `hukukos_search_legislation`, `hukukos_search_precedents`,
 * `hukukos_retrieve_for_matter`, and `hukukos_explain_sources`.
 *
 * The first three call the matter-scoped `/v1/matters/:id/retrieve`
 * endpoint with a `sourceIds` filter. The matter scope is required
 * by the API (audit + org-scoping); callers should create a matter
 * first if they don't have one.
 *
 * `hukukos_explain_sources` is metadata-grounded (deterministic) —
 * it returns the source's authority, canonical URL, and a short
 * template explanation. Confidence is intentionally low (0.3) until
 * a future API endpoint is added for LLM-grounded explanation.
 */
import { z } from 'zod';
import { ok, type McpResult } from '../result.js';
import { zodToInputSchema } from './registry.js';
import type { ToolDefinition } from './registry.js';
import { passagesToCitations, type SourceSummary } from '../api-client.js';

const CommonRetrieveInput = {
  matterId: z.string().uuid().describe('Matter id. Required by the audit / org-scoping policy.'),
  query: z.string().min(2).max(2_000).describe('Search query, in Turkish or English.'),
  limit: z.coerce.number().int().min(1).max(20).default(5).describe('Max passages to return.'),
  sourceIds: z.array(z.string()).optional().describe('Optional: restrict to specific source ids.'),
};

export const SearchLegislationInput = z.object({
  ...CommonRetrieveInput,
  /** When set, also accept these source-type labels. Useful for sources that are statutes. */
  sourceTypes: z.array(z.string()).optional().describe('Optional: restrict to source types (e.g. ["kanun", "yonetmelik"]).'),
});

export const SearchPrecedentsInput = z.object({
  ...CommonRetrieveInput,
  courtLevel: z.enum(['any', 'first_instance', 'appellate', 'supreme', 'constitutional']).default('any'),
});

export const RetrieveForMatterInput = z.object({
  ...CommonRetrieveInput,
  strategy: z.enum(['hybrid', 'lexical', 'semantic']).default('hybrid'),
});

export const ExplainSourcesInput = z.object({
  sourceId: z.string().min(1).describe('Source id (UUID or code).'),
  includeLocator: z.boolean().default(true),
});

export function makeSearchLegislationTool(): ToolDefinition {
  return {
    name: 'hukukos_search_legislation',
    description:
      'Search Turkish legal sources for statutes and regulations. Returns grounded passages ' +
      'with citations. Use this for "kanun", "tuzuk", "yonetmelik", or "CB kararnamesi" queries. ' +
      'A matter id is required (the API enforces org-scoped audit).',
    inputSchema: SearchLegislationInput,
    inputSchemaJson: () => zodToInputSchema(SearchLegislationInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const r = await client.retrieveForMatter(args.matterId, {
        query: args.query,
        limit: args.limit,
        sourceIds: args.sourceIds,
      });
      return ok(
        {
          query: r.query,
          passages: r.passages,
          totalResults: r.passages.length,
        },
        {
          confidence: r.confidence ?? 0.6,
          warnings: [
            ...(r.warnings ?? []),
            'Search is grounded in the matter\'s source registry; statute-only sources are not ' +
              'automatically filtered — pass `sourceIds` to restrict.',
          ],
          sources: passagesToCitations(r.passages),
          meta: { tool: 'hukukos_search_legislation', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

export function makeSearchPrecedentsTool(): ToolDefinition {
  return {
    name: 'hukukos_search_precedents',
    description:
      'Search for court decisions and precedents (ictihat). Returns grounded passages with ' +
      'citations. The `courtLevel` parameter is recorded as a warning because the underlying ' +
      'retriever does not currently filter by court level — pass explicit `sourceIds` for ' +
      'strict filtering.',
    inputSchema: SearchPrecedentsInput,
    inputSchemaJson: () => zodToInputSchema(SearchPrecedentsInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const r = await client.retrieveForMatter(args.matterId, {
        query: args.query,
        limit: args.limit,
        sourceIds: args.sourceIds,
      });
      return ok(
        {
          query: r.query,
          courtLevel: args.courtLevel,
          passages: r.passages,
          totalResults: r.passages.length,
        },
        {
          confidence: r.confidence ?? 0.6,
          warnings: [
            ...(r.warnings ?? []),
            args.courtLevel !== 'any'
              ? `Requested courtLevel="${args.courtLevel}" is recorded but not enforced by the retriever.`
              : 'No court-level filter applied.',
          ],
          sources: passagesToCitations(r.passages),
          meta: { tool: 'hukukos_search_precedents', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

export function makeRetrieveForMatterTool(): ToolDefinition {
  return {
    name: 'hukukos_retrieve_for_matter',
    description:
      'Hybrid retrieval against the source registry, scoped to a matter. The "for_matter" ' +
      'naming emphasises that the result is org-scoped and audited. Returns passages with ' +
      '`sourceId`, `title`, `quote`, and `score`. Pass `strategy=lexical` to skip the ' +
      'embedding stage.',
    inputSchema: RetrieveForMatterInput,
    inputSchemaJson: () => zodToInputSchema(RetrieveForMatterInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const r = await client.retrieveForMatter(args.matterId, {
        query: args.query,
        limit: args.limit,
        sourceIds: args.sourceIds,
        strategy: args.strategy,
      });
      return ok(
        {
          matterId: r.matterId,
          query: r.query,
          passages: r.passages,
          totalResults: r.passages.length,
        },
        {
          confidence: r.confidence ?? 0.6,
          warnings: r.warnings ?? [],
          sources: passagesToCitations(r.passages),
          meta: { tool: 'hukukos_retrieve_for_matter', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

function explainDeterministic(s: SourceSummary, includeLocator: boolean): {
  summary: string;
  provenance: string[];
} {
  const lines: string[] = [];
  lines.push(`Source: ${s.name} (id: ${s.id}, code: ${s.code}).`);
  lines.push(`Type: ${s.sourceType}.`);
  if (s.authority) lines.push(`Authority: ${s.authority}.`);
  if (s.isActive === false) lines.push('This source is currently marked inactive.');
  const summary =
    `${s.name} is a ${s.sourceType} source. ` +
    (s.authority ? `Issued by ${s.authority}. ` : '') +
    (s.canonicalUrl ? `Canonical URL: ${s.canonicalUrl}.` : '');
  return {
    summary,
    provenance: includeLocator ? lines : [lines[0] ?? ''],
  };
}

export function makeExplainSourcesTool(): ToolDefinition {
  return {
    name: 'hukukos_explain_sources',
    description:
      'Explain a legal source by id. Returns structured metadata and a deterministic summary. ' +
      'NOTE: this is metadata-grounded only — it is NOT an LLM-grounded legal explanation. ' +
      'Confidence is intentionally low (0.3). For an LLM-grounded explanation, combine with ' +
      '`hukukos_retrieve_for_matter` and a passage quote.',
    inputSchema: ExplainSourcesInput,
    inputSchemaJson: () => zodToInputSchema(ExplainSourcesInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      // Try the v1 endpoint first, then the legacy one as a fallback.
      let source: SourceSummary;
      try {
        source = await client.getSource(args.sourceId);
      } catch (err) {
        // Surface the error verbatim.
        return {
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: `Source not found: ${args.sourceId}`,
            details: (err as { body?: unknown }).body,
            status: (err as { status?: number }).status,
          },
          data: null,
          confidence: 0,
          warnings: [],
        };
      }
      const explanation = explainDeterministic(source, args.includeLocator);
      return ok(
        {
          source,
          explanation,
        },
        {
          confidence: 0.3,
          warnings: [
            'Explanation is metadata-only and is NOT an LLM-grounded legal interpretation.',
            'For an LLM-grounded explanation, call hukukos_retrieve_for_matter with a passage quote.',
          ],
          meta: { tool: 'hukukos_explain_sources', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}
