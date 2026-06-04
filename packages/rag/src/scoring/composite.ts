/**
 * Spec §5.4 — composite (final) score is a weighted blend of the
 * per-dimension scores produced earlier in the pipeline:
 *
 *   composite = relevance * 0.50
 *             + authority  * 0.30
 *             + freshness  * 0.20
 *
 * Inputs are clamped to [0, 1] defensively; the result is also clamped to [0, 1].
 */

export const COMPOSITE_WEIGHTS = {
  relevance: 0.5,
  authority: 0.3,
  freshness: 0.2,
} as const;

export interface CompositeInputs {
  relevance: number;
  authority: number;
  freshness: number;
}

const FLOOR = 0;
const CEIL = 1;

function clamp01(n: number): number {
  return Math.max(FLOOR, Math.min(CEIL, n));
}

export function scoreComposite(inputs: CompositeInputs): number {
  const r = clamp01(inputs.relevance);
  const a = clamp01(inputs.authority);
  const f = clamp01(inputs.freshness);
  const raw =
    r * COMPOSITE_WEIGHTS.relevance +
    a * COMPOSITE_WEIGHTS.authority +
    f * COMPOSITE_WEIGHTS.freshness;
  return clamp01(raw);
}
