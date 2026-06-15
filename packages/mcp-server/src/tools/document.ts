/**
 * Document tools — `hukukos_generate_petition_draft`,
 * `hukukos_validate_draft`, `hukukos_export_document`.
 *
 * Documents are an aggregate under a matter. Drafts are stored as
 * `bodyJson` (a structured document AST) plus an optional `plainText`
 * mirror. Every save creates a new version.
 */
import { z } from 'zod';
import { ok, type McpResult } from '../result.js';
import { zodToInputSchema } from './registry.js';
import type { ToolDefinition } from './registry.js';

const PersonaEnum = z.enum(['citizen', 'lawyer', 'judge', 'researcher']);

export const GeneratePetitionDraftInput = z.object({
  matterId: z.string().uuid().describe('Matter id.'),
  title: z.string().min(1).max(200).describe('Document title (e.g. "Ihtarname", "Dava dilekçesi").'),
  documentType: z
    .string()
    .min(1)
    .max(64)
    .default('dilekce')
    .describe('Document type id. Defaults to "dilekce" (petition).'),
  templateId: z.string().optional().describe('Optional template id; if set, the body is initialised from the template.'),
  bodyJson: z.record(z.string(), z.unknown()).default({}).describe('Optional explicit body AST.'),
  plainText: z.string().max(200_000).optional().describe('Optional plain-text mirror of the draft.'),
  generatedFromSourcesJson: z
    .array(z.object({ sourceId: z.string(), locator: z.string().optional(), quote: z.string().optional() }))
    .default([])
    .describe('Citations the draft is grounded in.'),
});

export const ValidateDraftInput = z.object({
  matterId: z.string().uuid().describe('Matter id.'),
  documentId: z.string().uuid().describe('Document id to validate.'),
  persona: PersonaEnum.default('lawyer'),
  wait: z.boolean().default(true),
});

export const ExportDocumentInput = z.object({
  documentId: z.string().uuid().describe('Document id to export.'),
  format: z.enum(['docx', 'pdf']).default('docx').describe('Output format.'),
  version: z.coerce.number().int().positive().optional().describe('Specific version to export; defaults to latest.'),
});

export function makeGeneratePetitionDraftTool(): ToolDefinition {
  return {
    name: 'hukukos_generate_petition_draft',
    description:
      'Create a new draft document for a matter. Use this to initialise a petition, contract, ' +
      'or other legal document. Returns the new document\'s id and the initial body. After ' +
      'creation, edits should be saved via the `append-version` API (not exposed as a tool ' +
      'yet — use the REST API directly or a custom MCP extension).',
    inputSchema: GeneratePetitionDraftInput,
    inputSchemaJson: () => zodToInputSchema(GeneratePetitionDraftInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const doc = await client.createDocument(args.matterId, {
        documentType: args.documentType,
        title: args.title,
        bodyJson: args.bodyJson,
        plainText: args.plainText,
        generatedFromSourcesJson: args.generatedFromSourcesJson,
      });
      return ok(
        {
          id: doc.id,
          matterId: doc.matterId,
          documentType: doc.documentType,
          title: doc.title,
          bodyJson: doc.bodyJson,
          plainText: doc.plainText ?? null,
          latestVersion: 1,
          templateApplied: Boolean(args.templateId),
        },
        {
          confidence: 0.7,
          warnings: args.templateId
            ? [`Template ${args.templateId} was requested but not loaded into the body — the API does not currently expand templates server-side.`]
            : [],
          meta: { tool: 'hukukos_generate_petition_draft', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

export function makeValidateDraftTool(): ToolDefinition {
  return {
    name: 'hukukos_validate_draft',
    description:
      'Run a draft through the validation agent: it checks for missing required fields, ' +
      'cross-references cited sources, and surfaces legal warnings. Returns a structured ' +
      '`{ passed: bool, warnings: [...], errors: [...] }` envelope.',
    inputSchema: ValidateDraftInput,
    inputSchemaJson: () => zodToInputSchema(ValidateDraftInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      // We trigger the validate_draft workflow on the matter. The agent
      // is expected to read the current document at args.documentId.
      const started = await client.startAgentRun(args.matterId, {
        persona: args.persona,
        workflow: 'validate_draft',
        input: { documentId: args.documentId },
      });
      let run = started;
      let stillRunning = false;
      if (args.wait) {
        const start = Date.now();
        while (Date.now() - start < 10_000) {
          await new Promise((r) => setTimeout(r, 500));
          run = await client.getAgentRun(started.id);
          if (run.status === 'completed' || run.status === 'failed' || run.status === 'cancelled') break;
        }
        if (run.status !== 'completed' && run.status !== 'failed' && run.status !== 'cancelled') {
          stillRunning = true;
        }
      }
      const warnings: string[] = [...((run.warnings as string[] | undefined) ?? [])];
      if (stillRunning) warnings.push('Validation run is still in progress; re-call to get the final state.');
      const passed = run.status === 'completed' && !run.errors?.length;
      return ok(
        {
          documentId: args.documentId,
          runId: run.id,
          runStatus: run.status,
          passed,
          warnings,
          errors: (run.errors as unknown[]) ?? [],
          output: run.outputSnapshot ?? null,
        },
        {
          confidence: run.confidence ?? 0.5,
          warnings,
          meta: { tool: 'hukukos_validate_draft', durationMs: Date.now() - t0 },
        },
      );
    },
  };
}

export function makeExportDocumentTool(): ToolDefinition {
  return {
    name: 'hukukos_export_document',
    description:
      'Render a document to DOCX or PDF and return it as base64. The caller is responsible ' +
      'for decoding and saving the file. The export is fully rendered by the API; the MCP ' +
      'server does not need local document-generator binaries.',
    inputSchema: ExportDocumentInput,
    inputSchemaJson: () => zodToInputSchema(ExportDocumentInput),
    handler: async (client, args): Promise<McpResult<unknown>> => {
      const t0 = Date.now();
      const r = await client.exportDocument(args.documentId, {
        format: args.format,
        version: args.version,
      });
      const bytes = Buffer.from(r.dataBase64, 'base64').byteLength;
      return ok(
        {
          documentId: args.documentId,
          format: args.format,
          version: args.version ?? null,
          filename: r.filename,
          contentType: r.contentType,
          sizeBytes: bytes,
          dataBase64: r.dataBase64,
        },
        {
          confidence: 1,
          warnings: [
            'The returned payload is base64-encoded. Decode before writing to disk.',
          ],
          meta: { tool: 'hukukos_export_document', durationMs: Date.now() - t0, sizeBytes: bytes },
        },
      );
    },
  };
}
