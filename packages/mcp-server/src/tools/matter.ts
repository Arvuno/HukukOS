/**
 * Matter tools — `hukukos_create_matter`, `hukukos_get_matter`,
 * `hukukos_update_matter`.
 *
 * These are the root of the legal matter aggregate. All other
 * workflows (intake, classification, retrieval, draft) hang off
 * a matter id.
 */
import { z } from 'zod';
import { ok, type McpResult, type McpToolResult } from '../result.js';
import { zodToInputSchema } from './registry.js';
import type { ToolDefinition } from './registry.js';
import type { HukukosApiClient, MatterDetail, MatterSummary } from '../api-client.js';

const JurisdictionEnum = z.enum(['TR', 'EU', 'INTL']).default('TR');

export const CreateMatterInput = z.object({
  title: z.string().min(1).max(200).describe('Short human title for the matter.'),
  jurisdiction: JurisdictionEnum.describe('Jurisdiction (default TR).'),
  domain: z.string().min(1).max(64).optional().describe('Legal domain (e.g. "is_hukuku").'),
  workflowType: z.string().min(1).max(64).optional().describe('Workflow type id (e.g. "dilekce", "sozlesme_inceleme").'),
  status: z.string().min(1).max(64).optional().describe('Optional initial status. Defaults to "intake".'),
  structuredDslJson: z
    .record(z.string(), z.unknown())
    .default({})
    .describe('Optional initial DSL payload. May be empty for a draft matter.'),
  dslSchemaVersion: z.string().min(1).max(16).default('1.0'),
});

export const GetMatterInput = z.object({
  id: z.string().uuid().describe('Matter id (UUID).'),
});

export const UpdateMatterInput = z.object({
  id: z.string().uuid().describe('Matter id (UUID).'),
  structuredDslJson: z.record(z.string(), z.unknown()).describe('Replacement DSL payload.'),
  dslSchemaVersion: z.string().min(1).max(16).optional(),
  status: z.string().min(1).max(64).optional().describe('Optional status transition.'),
});

type CreateOut = { id: string; status: string; createdAt: string; warnings: string[] };
type GetOut = MatterDetail;
type UpdateOut = MatterDetail;

export function makeCreateMatterTool(): ToolDefinition {
  return {
    name: 'hukukos_create_matter',
    description:
      'Create a new legal matter (a "case") in HukukOS. The returned `id` is required by every ' +
      'downstream tool. If you have a user story, prefer calling `hukukos_intake_matter` first ' +
      'so the agent engine can extract facts; for a bare aggregate use this tool.',
    inputSchema: CreateMatterInput,
    inputSchemaJson: () => zodToInputSchema(CreateMatterInput),
    handler: async (
      client: HukukosApiClient,
      args,
    ): Promise<McpResult<CreateOut>> => {
      const t0 = Date.now();
      const matter = await client.createMatter(args);
      const result: McpToolResult<CreateOut> = ok(
        {
          id: matter.id,
          status: matter.status,
          createdAt: matter.createdAt,
          warnings: [],
        },
        {
          confidence: 1,
          warnings: [],
          meta: { tool: 'hukukos_create_matter', durationMs: Date.now() - t0 },
        },
      );
      return result;
    },
  };
}

export function makeGetMatterTool(): ToolDefinition {
  return {
    name: 'hukukos_get_matter',
    description:
      'Fetch a single matter by id, including its structured DSL, status, and recent events. ' +
      'Use this to confirm a matter exists before doing retrieval or document operations on it.',
    inputSchema: GetMatterInput,
    inputSchemaJson: () => zodToInputSchema(GetMatterInput),
    handler: async (client, args): Promise<McpResult<GetOut>> => {
      const t0 = Date.now();
      const matter = await client.getMatter(args.id);
      return ok(matter as GetOut, {
        confidence: 1,
        warnings: [],
        meta: { tool: 'hukukos_get_matter', durationMs: Date.now() - t0 },
      });
    },
  };
}

export function makeUpdateMatterTool(): ToolDefinition {
  return {
    name: 'hukukos_update_matter',
    description:
      'Replace a matter\'s structured DSL. Use this after a classification or extraction step ' +
      'has produced a new DSL snapshot. Pass the FULL new payload — partial merges are not ' +
      'supported at the API level.',
    inputSchema: UpdateMatterInput,
    inputSchemaJson: () => zodToInputSchema(UpdateMatterInput),
    handler: async (client, args): Promise<McpResult<UpdateOut>> => {
      const t0 = Date.now();
      const matter = await client.updateMatter(args.id, {
        structuredDslJson: args.structuredDslJson,
        dslSchemaVersion: args.dslSchemaVersion,
        status: args.status,
      });
      return ok(matter as UpdateOut, {
        confidence: 0.9,
        warnings: [],
        meta: { tool: 'hukukos_update_matter', durationMs: Date.now() - t0 },
      });
    },
  };
}

/** Internal helper: list matters (not a top-level tool, but used by tests). */
export async function listMattersInternal(
  client: HukukosApiClient,
  query?: { status?: string; domain?: string; limit?: number; cursor?: string },
): Promise<{ items: MatterSummary[]; cursor?: string | null }> {
  return client.listMatters(query);
}
