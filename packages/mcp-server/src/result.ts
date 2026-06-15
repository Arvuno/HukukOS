/**
 * Structured tool-result envelope.
 *
 * Every successful MCP tool call returns a `McpToolResult<T>`. The
 * envelope is stable across tools so that downstream hosts (agents,
 * Claude Desktop) can render results consistently:
 *
 *   {
 *     ok: true,
 *     data: <tool-specific payload>,
 *     confidence: 0..1,            // how much the result is grounded
 *     warnings: string[],          // caveats the agent MUST surface
 *     sources: CitationRef[],      // optional, source-grounded results
 *     meta: { ... }                // optional, tool-specific metadata
 *   }
 *
 * `confidence` and `warnings` are required by the MCP server spec
 * so that agents can reason about reliability of legal content.
 */
import type { McpErrorPayload } from './errors.js';

export interface CitationRef {
  sourceId: string;
  locator?: string;
  title?: string;
}

export interface McpToolResultMeta {
  /** Wall-clock duration of the underlying API call, ms. */
  durationMs?: number;
  /** The MCP tool name that produced the result. */
  tool?: string;
  /** Number of upstream calls made. */
  upstreamCalls?: number;
  /** Tool-specific extras (kept open for forward-compat). */
  [k: string]: unknown;
}

export interface McpToolResult<T> {
  ok: true;
  data: T;
  /** 0..1. Default 0.5. Tools that hit the API can leave it at the API's `confidence`. */
  confidence: number;
  warnings: string[];
  sources?: CitationRef[];
  meta?: McpToolResultMeta;
}

export type McpResult<T> = McpToolResult<T> | McpErrorPayload;

export function ok<T>(data: T, opts: Partial<Omit<McpToolResult<T>, 'ok' | 'data'>> = {}): McpToolResult<T> {
  return {
    ok: true,
    data,
    confidence: clamp01(opts.confidence ?? 0.5),
    warnings: opts.warnings ?? [],
    sources: opts.sources,
    meta: opts.meta,
  };
}

export function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

/** Convert an `McpResult` to the wire shape returned to MCP hosts. */
export function toMcpContent<T>(r: McpResult<T>): {
  isError?: boolean;
  content: Array<{ type: 'text'; text: string }>;
} {
  if (r.ok) {
    return {
      content: [{ type: 'text', text: JSON.stringify(r, null, 2) }],
    };
  }
  return {
    isError: true,
    content: [{ type: 'text', text: JSON.stringify(r, null, 2) }],
  };
}
