import type { Template } from './types.js';

export interface SectionContextFact {
  id: string;
  kind: string;
  summary: string;
}

export interface SectionContextCitation {
  id: string;
  kind: string;
  passage: string;
}

export interface SectionContext {
  fields: Record<string, unknown>;
  facts: SectionContextFact[];
  citations: SectionContextCitation[];
}

export interface SectionCitationSlot {
  id: string;
  resolved: boolean;
  source_id?: string;
}

export interface SectionPlan {
  key: string;
  title: string;
  ordinal: number;
  body_paragraphs: string[];
  citation_slots: SectionCitationSlot[];
  missing_facts: string[];
  generator_instruction: string;
}

export interface SectionPlanResult {
  sections: SectionPlan[];
  warnings: string[];
}

/**
 * Build a per-section plan from a Template + SectionContext.
 *
 * Pure function: no I/O, no LLM. Surfaces `missing_facts` and unresolved
 * citation slots rather than inventing values. The agent engine reads
 * the warnings to drive follow-up retrievals.
 */
export function buildSections(template: Template, ctx: SectionContext): SectionPlanResult {
  const warnings: string[] = [];
  const factKinds = new Set(ctx.facts.map((f) => f.kind));
  const citationByKind = new Map<string, SectionContextCitation>();
  for (const c of ctx.citations) {
    if (!citationByKind.has(c.kind)) citationByKind.set(c.kind, c);
  }

  const sections: SectionPlan[] = template.sections.map((s, idx) => {
    const missing: string[] = [];
    for (const required of s.required_facts) {
      if (!factKinds.has(required)) missing.push(required);
    }
    if (missing.length > 0) {
      warnings.push(`section "${s.key}" is missing required fact kinds: ${missing.join(', ')}`);
    }

    const citationSlots: SectionCitationSlot[] = s.citation_required
      ? s.allowed_sources.map((src) => {
          const c = citationByKind.get(src);
          if (c) return { id: `${s.key}:${src}`, resolved: true, source_id: c.id };
          warnings.push(`section "${s.key}" requires a citation of kind "${src}" but none was provided`);
          return { id: `${s.key}:${src}`, resolved: false };
        })
      : [];

    return {
      key: s.key,
      title: s.title,
      ordinal: idx,
      body_paragraphs: [],
      citation_slots: citationSlots,
      missing_facts: missing,
      generator_instruction: s.generator_instruction,
    };
  });

  return { sections, warnings };
}
