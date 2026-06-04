import { err, ok, type Result } from '@hukukos/core';
import type { AuthorityType, JurisdictionCode, LegalDomain, LegalWorkflowType } from '@hukukos/legal-dsl';
import type { Template } from './types.js';
import type { TemplateRegistry } from './registry.js';

export interface SelectionCriteria {
  jurisdiction: JurisdictionCode;
  domain: LegalDomain;
  workflowType: LegalWorkflowType;
  /** Optional tie-breaker; if set, an exact-match `target_authority` wins over `ANY`. */
  authority?: AuthorityType;
}

export type SelectionError =
  | { kind: 'no_match'; criteria: SelectionCriteria }
  | { kind: 'multiple_matches'; criteria: SelectionCriteria; candidates: string[] };

/**
 * Pick the best Template for a given matter.
 *
 * See docs/superpowers/specs/2026-06-04-petition-template-system-design.md §8.
 * Returns `Result<Template, SelectionError>` so callers can branch on the
 * discriminated `kind` without exception handling.
 */
export function selectTemplate(
  registry: TemplateRegistry,
  criteria: SelectionCriteria,
): Result<Template, SelectionError> {
  const all = registry.list();
  const candidates = all.filter(
    (t) =>
      t.jurisdiction === criteria.jurisdiction &&
      t.domain === criteria.domain &&
      t.workflow_type === criteria.workflowType,
  );

  if (candidates.length === 0) {
    return err({ kind: 'no_match', criteria });
  }

  if (candidates.length === 1) {
    return ok(candidates[0]!);
  }

  // If an authority is provided, prefer the exact match; the rest are 'ANY'.
  if (criteria.authority !== undefined) {
    const exact = candidates.find((t) => t.target_authority === criteria.authority);
    if (exact) return ok(exact);
  }

  // Differ only by target_authority: prefer exact, else ANY.
  const authDistinctions = new Set(candidates.map((c) => c.target_authority));
  if (authDistinctions.size === candidates.length) {
    // all distinct authorities → can rank by exact match
    if (criteria.authority !== undefined) {
      const exact = candidates.find((t) => t.target_authority === criteria.authority);
      if (exact) return ok(exact);
    }
    // fall through: ambiguous
  }

  return err({
    kind: 'multiple_matches',
    criteria,
    candidates: candidates.map((c) => `${c.template_id}@${c.version}`),
  });
}
