import type { AgentRunT } from '@/lib/api/schemas/agent-run';

/**
 * Sibling of extract-output.ts: pulls the classification + routing outputs
 * from a run.
 *
 * The engine emits:
 * - `classify` step → `{ primaryDomain, workflowType, agentConfidence }`
 * - `route` step    → `{ authorities: Authority[] }`
 *
 * Each lives in `outputSnapshot.value` (open `unknown`). We defensively
 * project to typed arrays/objects so a partial payload still renders.
 *
 * `authorities[i].name`     — human label (e.g. "İş Mahkemesi")
 * `authorities[i].kind`     — `court` | `commission` | `authority` | `arbitration`
 * `authorities[i].confidence` — 0..1
 * `authorities[i].rationale`  — why this authority was suggested
 */

export interface Authority {
  name: string;
  kind: 'court' | 'commission' | 'authority' | 'arbitration' | string;
  confidence: number;
  rationale?: string;
}

export interface ClassificationSuggestion {
  /** Domain the engine chose (e.g. "is_hukuku"). */
  primaryDomain?: string;
  /** Workflow type (e.g. "dava", "ihtar", "sozlesme"). */
  workflowType?: string;
  /** Engine's confidence in the classification, 0..1. */
  agentConfidence?: number;
  /** Ranked authorities the engine recommends. */
  authorities: Authority[];
}

/** Empty authorities list — used as the "no suggestion yet" sentinel. */
const EMPTY: ClassificationSuggestion = { authorities: [] };

/**
 * Read the engine's classification + routing from a run's outputSnapshot.
 * Returns `{ authorities: [] }` (not null) when absent or malformed, so the
 * UI can always render the panel without nullish branching.
 */
export function extractClassification(run: AgentRunT | undefined | null): ClassificationSuggestion {
  if (!run?.outputSnapshot) return { ...EMPTY };
  const value = run.outputSnapshot.value as Partial<ClassificationSuggestion> | null | undefined;
  if (!value || typeof value !== 'object') return { ...EMPTY };

  const authorities = Array.isArray(value.authorities) ? value.authorities : [];
  const cleaned: Authority[] = authorities
    .filter((a) => a != null && typeof a === 'object')
    .map((a) => ({
      name: typeof a.name === 'string' ? a.name : 'Bilinmeyen merci',
      kind: typeof a.kind === 'string' ? a.kind : 'authority',
      confidence: typeof a.confidence === 'number' && a.confidence >= 0 && a.confidence <= 1
        ? a.confidence
        : 0.5,
      rationale: typeof a.rationale === 'string' ? a.rationale : undefined,
    }));

  return {
    primaryDomain: typeof value.primaryDomain === 'string' ? value.primaryDomain : undefined,
    workflowType: typeof value.workflowType === 'string' ? value.workflowType : undefined,
    agentConfidence: typeof value.agentConfidence === 'number' && value.agentConfidence >= 0 && value.agentConfidence <= 1
      ? value.agentConfidence
      : undefined,
    authorities: cleaned,
  };
}

/** Did the engine produce at least one authority suggestion? */
export function hasClassification(s: ClassificationSuggestion): boolean {
  return s.authorities.length > 0 || s.primaryDomain !== undefined;
}

// ─── Evidence checklist ──────────────────────────────────────────────────────

export interface EvidenceChecklistItem {
  label: string;
  /** 0..100; items ≥ 80 render as "high priority". */
  priority: number;
  rationale?: string;
}

/**
 * Engine emits `{ evidenceChecklist: EvidenceChecklistItem[] }` after the
 * `evidence_check` step. Returns [] when absent or malformed.
 */
export function extractEvidenceChecklist(run: AgentRunT | undefined | null): EvidenceChecklistItem[] {
  if (!run?.outputSnapshot) return [];
  const value = run.outputSnapshot.value as { evidenceChecklist?: unknown } | null | undefined;
  if (!value || typeof value !== 'object') return [];
  const list = (value as { evidenceChecklist?: unknown }).evidenceChecklist;
  if (!Array.isArray(list)) return [];
  return list
    .filter((it): it is Partial<EvidenceChecklistItem> => it != null && typeof it === 'object')
    .map((it) => ({
      label: typeof it.label === 'string' ? it.label : 'Bilinmeyen delil',
      priority: typeof it.priority === 'number' ? Math.max(0, Math.min(100, it.priority)) : 0,
      rationale: typeof it.rationale === 'string' ? it.rationale : undefined,
    }));
}
