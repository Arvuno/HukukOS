import type { JurisdictionCode } from '@hukukos/legal-dsl';
import type { SectionContext, SectionPlanResult } from './section-builder.js';
import { buildSections } from './section-builder.js';
import { applyTone } from './tone.js';
import type { OutputFormat, Template, Tone } from './types.js';

export interface RenderContext {
  fields: Record<string, unknown>;
  facts: SectionContext['facts'];
  citations: SectionContext['citations'];
}

export type RenderedBlockType = 'heading' | 'paragraph' | 'list' | 'citation-slot' | 'placeholder';

export interface RenderedBlock {
  type: RenderedBlockType;
  text?: string;
  items?: string[];
  citation?: {
    label: string;
    status: 'pending' | 'resolved' | 'unresolved';
    source_ids: string[];
  };
  section_key?: string;
}

export interface RenderedDocument {
  template_id: string;
  version: string;
  is_draft: true;
  safety_banner: string[];
  output_format: OutputFormat;
  blocks: RenderedBlock[];
  metadata: { tone: Tone; jurisdiction: JurisdictionCode };
}

const SAFETY_PREFIX = '⚠️ TASLAK — ';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Render a Template + RenderContext into a structured `RenderedDocument`.
 *
 * Deterministic: no LLM, no I/O. If a pre-computed `plan` is passed in, the
 * renderer uses it as-is; otherwise it builds the plan from the context.
 * Either way, the output is a flat block list ready for `document-generator`.
 */
export function renderTemplate(
  template: Template,
  ctx: RenderContext,
  plan?: SectionPlanResult,
): RenderedDocument {
  const resolved = plan ?? buildSections(template, ctx);

  const safetyBanner: string[] = template.safety_notes.map((n) => `${SAFETY_PREFIX}${n}`);
  if (safetyBanner.length === 0) {
    safetyBanner.push(`${SAFETY_PREFIX}Bu belge taslaktır; avukat incelemesi zorunludur.`);
  }

  const blocks: RenderedBlock[] = [];

  for (const sec of resolved.sections) {
    const sectionSpec = template.sections.find((s) => s.key === sec.key);
    blocks.push({ type: 'heading', text: sec.title.toUpperCase(), section_key: sec.key });

    // Open the section with the tone-correct greeting.
    blocks.push({
      type: 'paragraph',
      text: applyTone('{{opening}}', template.tone),
      section_key: sec.key,
    });

    // Fill required_fields as a placeholder block list.
    for (const f of template.required_fields) {
      const raw = ctx.fields[f.name];
      const value = isRecord(raw) || raw === undefined ? `[${f.name}]` : String(raw);
      blocks.push({
        type: 'placeholder',
        text: `${f.hint}: ${value}`,
        section_key: sec.key,
      });
    }

    // Citation slot(s) for the section.
    for (const slot of sec.citation_slots) {
      const src = ctx.citations.find((c) => `${sec.key}:${c.kind}` === slot.id);
      blocks.push({
        type: 'citation-slot',
        section_key: sec.key,
        citation: {
          label: sectionSpec?.title ?? sec.key,
          status: slot.resolved ? 'resolved' : 'pending',
          source_ids: src ? [src.id] : [],
        },
      });
    }

    // Close the section with the tone-correct farewell.
    blocks.push({
      type: 'paragraph',
      text: applyTone('{{closing}}', template.tone),
      section_key: sec.key,
    });
  }

  return {
    template_id: template.template_id,
    version: template.version,
    is_draft: true,
    safety_banner: safetyBanner,
    output_format: template.output_format_rules,
    blocks,
    metadata: { tone: template.tone, jurisdiction: template.jurisdiction },
  };
}
