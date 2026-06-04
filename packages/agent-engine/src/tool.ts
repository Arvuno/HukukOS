/**
 * Tool interface for agent-callable actions.
 *
 * Tools are the deterministic counterpart to LLM calls: they perform a
 * specific, observable action (e.g. "look up a statute by reference",
 * "render a template", "send a notification") and return a typed result.
 *
 * The agent engine invokes tools via the `Tool` interface so workflows can
 * be unit-tested by stubbing the LLM and asserting which tools were called
 * with which arguments.
 */
import { z } from 'zod';

// ---------- Tool spec ----------

/**
 * Declarative description of a tool. Used both for documentation and to
 * drive LLM tool-use schemas. The engine never wires this up to a real
 * provider's tool-use format directly — adapters translate.
 */
export interface ToolSpec<I, O> {
  /** Stable, kebab-case name. */
  readonly name: string;
  /** Short, single-line description shown to the model. */
  readonly description: string;
  /** Zod schema for the input. */
  readonly inputSchema: z.ZodType<I>;
  /** Zod schema for the output. */
  readonly outputSchema: z.ZodType<O>;
  /** Risk tier — used by the engine to gate automatic invocation. */
  readonly risk: ToolRisk;
}

export type ToolRisk = 'safe' | 'read' | 'write' | 'external';

// ---------- Tool interface ----------

export interface Tool<I = unknown, O = unknown> {
  readonly spec: ToolSpec<I, O>;
  invoke(input: I, ctx: ToolContext): Promise<O>;
}

// ---------- Tool context ----------

/**
 * The context passed to a tool when it is invoked. Gives the tool access to
 * the run id, the matter id, the persona, and an emitter to publish progress
 * events. Tools MUST NOT mutate the run directly — that is the engine's
 * responsibility.
 */
export interface ToolContext {
  runId: string;
  matterId: string;
  persona: string;
  /** Emit a progress message visible to UI subscribers. */
  progress(message: string, percent?: number): void;
  /** Emit a warning that will be recorded on the run. */
  warn(message: string): void;
}

// ---------- Registry ----------

/**
 * A registry maps tool names to tool instances. The engine uses the
 * registry to dispatch tool calls coming from workflow steps. Tools may be
 * overridden in tests by registering a different implementation under the
 * same name.
 */
export class ToolRegistry {
  private readonly tools = new Map<string, Tool<unknown, unknown>>();

  register<I, O>(tool: Tool<I, O>): this {
    if (this.tools.has(tool.spec.name)) {
      throw new Error(`Tool "${tool.spec.name}" already registered`);
    }
    this.tools.set(tool.spec.name, tool as Tool<unknown, unknown>);
    return this;
  }

  get(name: string): Tool<unknown, unknown> | undefined {
    return this.tools.get(name);
  }

  list(): readonly Tool<unknown, unknown>[] {
    return Array.from(this.tools.values());
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }
}

// ---------- Helper builders ----------

/**
 * Helper to build a tool from a function. The spec must be supplied; the
 * function receives the parsed input and a context.
 */
export function defineTool<I, O>(spec: ToolSpec<I, O>, invoke: (input: I, ctx: ToolContext) => Promise<O>): Tool<I, O> {
  return {
    spec,
    async invoke(rawInput: unknown, ctx: ToolContext): Promise<O> {
      const parsed = spec.inputSchema.parse(rawInput);
      return invoke(parsed, ctx);
    },
  };
}
