/**
 * MCP tool registry.
 *
 * A `ToolDefinition` is a (name, description, Zod input schema, handler)
 * tuple. The MCP server iterates over the registry to populate the
 * `listTools` response and dispatches `callTool` requests.
 *
 * Handlers receive the API client + the parsed args and MUST return
 * an `McpResult<T>`. They MUST NOT throw — every error is captured
 * into the envelope so that downstream agents get structured data.
 */
import { z, type ZodTypeAny } from 'zod';
import type { HukukosApiClient } from '../api-client.js';
import type { McpResult } from '../result.js';
import { toToolError } from '../errors.js';

export type ToolHandler<T extends ZodTypeAny> = (
  client: HukukosApiClient,
  args: z.infer<T>,
) => Promise<McpResult<unknown>>;

export interface ToolDefinition<T extends ZodTypeAny = ZodTypeAny> {
  name: string;
  description: string;
  inputSchema: T;
  /** Convert the Zod schema to a JSON-Schema-shaped object for MCP. */
  inputSchemaJson: () => Record<string, unknown>;
  handler: ToolHandler<T>;
}

export class ToolRegistry {
  private tools = new Map<string, ToolDefinition>();

  add<T extends ZodTypeAny>(def: ToolDefinition<T>): this {
    if (this.tools.has(def.name)) {
      throw new Error(`Tool already registered: ${def.name}`);
    }
    this.tools.set(def.name, def as unknown as ToolDefinition);
    return this;
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()];
  }

  /** Dispatch a tool call. Returns the result envelope (never throws). */
  async call(
    name: string,
    rawArgs: unknown,
    client: HukukosApiClient,
  ): Promise<McpResult<unknown>> {
    const def = this.tools.get(name);
    if (!def) {
      return {
        ok: false,
        error: { code: 'NOT_FOUND', message: `Unknown tool: ${name}` },
        data: null,
        confidence: 0,
        warnings: [],
      };
    }
    const parsed = def.inputSchema.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: `Invalid input for ${name}`,
          details: parsed.error.flatten(),
        },
        data: null,
        confidence: 0,
        warnings: [],
      };
    }
    try {
      return await def.handler(client, parsed.data);
    } catch (err) {
      return toToolError(err, `Tool ${name} failed`);
    }
  }
}

/** Build a JSON-Schema-shaped descriptor for an MCP tool. */
export function zodToInputSchema(schema: ZodTypeAny): Record<string, unknown> {
  // We use the SDK's `zodToJsonSchema` if available, but to keep
  // dependencies minimal we hand-roll the common cases.
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape as Record<string, ZodTypeAny>;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [key, value] of Object.entries(shape)) {
      properties[key] = describeZodType(value);
      if (!isOptionalZod(value)) required.push(key);
    }
    return {
      type: 'object',
      properties,
      ...(required.length ? { required } : {}),
      additionalProperties: false,
    };
  }
  return describeZodType(schema);
}

function isOptionalZod(t: ZodTypeAny): boolean {
  // Zod's `.isOptional()` survives wrapping (.default, .optional, .nullable).
  return (
    t.isOptional?.() === true ||
    (typeof (t as { _def?: { typeName?: string } })._def?.typeName === 'string' &&
      ((t as { _def: { typeName: string } })._def.typeName === 'ZodOptional' ||
        (t as { _def: { typeName: string } })._def.typeName === 'ZodDefault'))
  );
}

function describeZodType(t: ZodTypeAny): Record<string, unknown> {
  const def = (t as { _def?: { typeName?: string; innerType?: ZodTypeAny; values?: unknown[]; value?: unknown } })._def;
  const typeName: string = def?.typeName ?? 'ZodString';
  switch (typeName) {
    case 'ZodString':
      return { type: 'string' };
    case 'ZodNumber':
      return { type: 'number' };
    case 'ZodBoolean':
      return { type: 'boolean' };
    case 'ZodArray': {
      const inner = def?.innerType;
      return {
        type: 'array',
        items: inner ? describeZodType(inner) : { type: 'string' },
      };
    }
    case 'ZodEnum': {
      const values = (def?.values as unknown[] | undefined) ?? [];
      return { type: 'string', enum: values.map(String) };
    }
    case 'ZodLiteral': {
      const v = def?.value;
      return typeof v === 'number'
        ? { type: 'number', enum: [v] }
        : { type: 'string', enum: [String(v)] };
    }
    case 'ZodOptional':
    case 'ZodNullable':
      return def?.innerType ? describeZodType(def.innerType) : { type: 'string' };
    case 'ZodDefault':
      return def?.innerType ? describeZodType(def.innerType) : { type: 'string' };
    case 'ZodObject': {
      // Nested object — recurse.
      return zodToInputSchema(t);
    }
    case 'ZodRecord':
      return { type: 'object', additionalProperties: true };
    case 'ZodUnion': {
      // Find the first non-nullable option as a representative.
      const opts = (t as unknown as { options?: ZodTypeAny[] }).options ?? [];
      const first = opts.find((o) => {
        const tn = (o as { _def?: { typeName?: string } })._def?.typeName;
        return tn !== 'ZodNull' && tn !== 'ZodUndefined';
      });
      return first ? describeZodType(first) : { type: 'string' };
    }
    default:
      return { type: 'string' };
  }
}
