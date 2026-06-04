import { z } from 'zod';

/**
 * A legal document template.
 *
 * `body` is a sequence of typed blocks. Placeholders are explicit and named;
 * the renderer (or LLM) fills them with values from the user matter and
 * grounded citations from the RAG pipeline.
 */
export const BlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('heading'), text: z.string() }),
  z.object({ type: z.literal('paragraph'), text: z.string() }),
  z.object({ type: z.literal('list'), items: z.array(z.string()) }),
  z.object({
    type: z.literal('citation-slot'),
    /** The label that must appear in the rendered document, e.g. "Dayanak". */
    label: z.string(),
    /** Retrieval hint — what to look up. */
    query: z.string(),
  }),
  z.object({
    type: z.literal('placeholder'),
    name: z.string(),
    description: z.string(),
    required: z.boolean().default(true),
  }),
]);
export type Block = z.infer<typeof BlockSchema>;

export const TemplateSchema = z.object({
  id: z.string(),
  title: z.string(),
  domain: z.string(),
  language: z.literal('tr').default('tr'),
  /** Short human description of when to use this template. */
  description: z.string(),
  /** Required placeholders, in order. */
  placeholders: z.array(z.object({ name: z.string(), description: z.string() })),
  body: z.array(BlockSchema),
  /** Source documents this template is grounded in. */
  sourceRefs: z.array(z.string()).default([]),
  /** This template is a draft — final review required. */
  isDraft: z.literal(true).default(true),
});
export type Template = z.infer<typeof TemplateSchema>;

export const PlaceholderValueSchema = z.record(z.string(), z.string());
export type PlaceholderValues = z.infer<typeof PlaceholderValueSchema>;
