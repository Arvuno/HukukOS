import { CONFIDENCE_FLAGS, type ConfidenceFlag } from '../types/flags.js';

export interface MatterFacts {
  id: string;
  facts: string[];
}

export interface ComparablePrecedent {
  id: string;
  summary: string;
  compositeScore: number;
  flags: string[];
}

export interface ComparedFact {
  text: string;
  source: 'matter' | 'precedent';
  overlapScore: number;
}

export interface ComparedPrecedent {
  precedentId: string;
  matchedFacts: ComparedFact[];
  differences: ComparedFact[];
  relevanceScore: number;
  overlapBoost: number;
  cautionFlags: ConfidenceFlag[];
}

const MATCH_THRESHOLD = 0.2;
const OVERLAP_BOOST_MAX = 0.2;
const TURKISH_STOPWORDS = new Set([
  'bir', 'bu', 'şu', 've', 'ile', 'için', 'olarak', 'da', 'de', 'ki',
  'mi', 'mı', 'mu', 'mü', 'ne', 'o', 'ben', 'sen', 'biz', 'siz', 'onlar',
  'ama', 'ancak', 'fakat', 'gibi', 'kadar', 'sonra', 'önce', 'her', 'çok',
]);

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !TURKISH_STOPWORDS.has(w)),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

/**
 * Compare each precedent to the matter's facts using Jaccard token overlap.
 *   - Facts with overlap >= MATCH_THRESHOLD are `matchedFacts`.
 *   - The rest are `differences`.
 *   - relevanceScore = compositeScore + overlapBoost (capped at OVERLAP_BOOST_MAX).
 *   - cautionFlags is the intersection of input flags and the project's
 *     CONFIDENCE_FLAGS enum (invalid flags are dropped, not invented).
 */
export function compareToMatter(
  precedents: ComparablePrecedent[],
  matter: MatterFacts,
): ComparedPrecedent[] {
  const matterFactTokens = matter.facts.map(tokenize);
  const precedentTokens = precedents.map((p) => tokenize(p.summary));

  return precedents.map((p, i) => {
    const precTok = precedentTokens[i] as Set<string>;
    const matched: ComparedFact[] = [];
    const differences: ComparedFact[] = [];

    matter.facts.forEach((text, idx) => {
      const score = jaccard(matterFactTokens[idx] as Set<string>, precTok);
      const item: ComparedFact = { text, source: 'matter', overlapScore: score };
      if (score >= MATCH_THRESHOLD) matched.push(item); else differences.push(item);
    });

    // Also surface precedent-only statements as differences if they add
    // material new content not present in any matter fact.
    if (precTok.size > 0) {
      const maxMatterOverlap = Math.max(
        0,
        ...matterFactTokens.map((m) => jaccard(m as Set<string>, precTok)),
      );
      if (maxMatterOverlap < MATCH_THRESHOLD) {
        differences.push({ text: p.summary, source: 'precedent', overlapScore: maxMatterOverlap });
      }
    }

    const overlapBoost = Math.min(OVERLAP_BOOST_MAX, 0.2 * (matched.length / Math.max(matched.length, 1)));
    const relevanceScore = Math.max(0, Math.min(1, p.compositeScore + overlapBoost));

    const cautionFlags: ConfidenceFlag[] = (p.flags ?? []).filter(
      (f): f is ConfidenceFlag => (CONFIDENCE_FLAGS as readonly string[]).includes(f),
    );

    return {
      precedentId: p.id,
      matchedFacts: matched,
      differences,
      relevanceScore,
      overlapBoost,
      cautionFlags,
    };
  });
}
