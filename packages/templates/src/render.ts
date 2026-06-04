import type { Block, PlaceholderValues, Template } from './template.js';
import { ValidationError } from '@hukukos/core';

export interface RenderedBlock {
  type: Block['type'];
  text?: string;
  items?: string[];
  /** When the block is a citation slot, this carries the resolution outcome. */
  citation?: { label: string; status: 'pending' | 'resolved' | 'unresolved'; sourceIds: string[] };
}

export interface RenderResult {
  templateId: string;
  blocks: RenderedBlock[];
  isDraft: true;
}

/**
 * Render a template with placeholder values.
 *
 * This is a *deterministic* renderer — no LLM is called here. The renderer
 * is responsible for substituting placeholders and producing a structured
 * representation that downstream LLM-based steps can use to inject citation
 * quotes and source-grounded text.
 */
export function renderTemplate(template: Template, values: PlaceholderValues): RenderResult {
  const missing = template.placeholders.filter((p) => !(p.name in values));
  if (missing.length > 0) {
    throw new ValidationError('Missing placeholders', { missing: missing.map((m) => m.name) });
  }

  const fill = (text: string): string =>
    text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => values[name] ?? `{{${name}}}`);

  const blocks: RenderedBlock[] = template.body.map((b) => {
    switch (b.type) {
      case 'heading':
      case 'paragraph':
        return { type: b.type, text: fill(b.text) };
      case 'list':
        return { type: 'list', items: b.items.map(fill) };
      case 'citation-slot':
        return {
          type: 'citation-slot',
          citation: { label: b.label, status: 'pending', sourceIds: [] },
        };
      case 'placeholder':
        return { type: 'paragraph', text: fill(`{{${b.name}}}`) };
    }
  });

  return { templateId: template.id, blocks, isDraft: true };
}
