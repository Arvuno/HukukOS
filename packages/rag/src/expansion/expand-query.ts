import type { LegalDomain, LegalMatter } from '@hukukos/legal-dsl';
import { TR_DOMAIN_KEYWORDS } from '@hukukos/legal-dsl';
import { expandTerm } from './term-map.js';

export interface ExpandQueryInput {
  query: string;
  matter?: LegalMatter;
}

export interface ExpandQueryResult {
  original: string;
  terms: string[];
  domain?: LegalDomain;
  usedMatterContext: boolean;
}

const WORD_PUNCT_RE = /[.,;:!?()"']/g;

/**
 * Extract keyword phrases for a given legal domain.
 *
 * `TR_DOMAIN_KEYWORDS` is a list of `[regex, domain]` pairs. We invert it
 * to produce a list of human-readable phrase terms per domain by
 * reading the regex source and pulling out the verbatim literals.
 *
 * Example: for `commercial_electronic_communication`, the regex is
 *   /iys|İYS|izinsiz arama|ticari ileti|.../i
 * → terms like "iys", "izinsiz arama", "ticari ileti".
 */
function domainKeywordTerms(domain: LegalDomain): string[] {
  const out: string[] = [];
  for (const [pattern, d] of TR_DOMAIN_KEYWORDS) {
    if (d !== domain) continue;
    const src = pattern.source;
    // Split on top-level alternation. The map is hand-curated, so we
    // don't need a full regex parser — simple `|` outside groups is
    // sufficient and resilient to flag characters.
    const parts = splitTopLevelAlternation(src);
    for (const p of parts) {
      const cleaned = p.replace(/[\\^$.*+?()[\]{}]/g, '').trim();
      if (cleaned.length > 0 && !out.includes(cleaned)) out.push(cleaned);
    }
  }
  return out;
}

function splitTopLevelAlternation(src: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = '';
  for (const ch of src) {
    if (ch === '\\') { buf += ch; continue; }
    if (ch === '(') { depth++; buf += ch; continue; }
    if (ch === ')') { depth--; buf += ch; continue; }
    if (ch === '|' && depth === 0) {
      out.push(buf);
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.length > 0) out.push(buf);
  return out;
}

function dedupPush(arr: string[], v: string): void {
  if (!arr.includes(v)) arr.push(v);
}

/**
 * Spec §0 (query expansion decision):
 *   - Domain keywords from legal-dsl
 *   - Hand-curated term map
 *   - Cited sources from the matter
 *   - No LLM. Deterministic. Same input → same output.
 */
export function expandQuery(input: ExpandQueryInput): ExpandQueryResult {
  const out: string[] = [input.query];
  const usedMatter = !!input.matter;

  // 1. Term map: detect any whole-word abbreviation in the query.
  const words = input.query.split(/\s+/).filter(Boolean);
  for (const w of words) {
    const clean = w.replace(WORD_PUNCT_RE, '');
    if (!clean) continue;
    for (const t of expandTerm(clean)) {
      dedupPush(out, t);
    }
  }

  // 2. Domain keywords (from legal-dsl).
  if (input.matter) {
    const domains: LegalDomain[] = [
      input.matter.primaryDomain,
      ...(input.matter.secondaryDomains ?? []),
    ];
    for (const d of domains) {
      for (const k of domainKeywordTerms(d)) {
        dedupPush(out, k);
      }
    }

    // 3. Cited sources.
    for (const s of input.matter.legalSources ?? []) {
      if (s.label) dedupPush(out, s.label);
    }
    for (const p of input.matter.precedents ?? []) {
      if (p.label) dedupPush(out, p.label);
    }
  }

  return {
    original: input.query,
    terms: out,
    domain: input.matter?.primaryDomain,
    usedMatterContext: usedMatter,
  };
}
