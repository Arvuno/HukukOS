/**
 * LLM provider abstraction.
 *
 * Real implementations: Anthropic (claude-opus-4-8, claude-sonnet-4-6), OpenAI,
 * local models. The interface is intentionally narrow so the engine does not
 * bind to provider-specific features.
 *
 * Two layers of API:
 *
 *  1. **Text API** — `chat` / `streamText` / `completeText` for natural-language
 *     generation. These accept and return free-form text. The agent engine uses
 *     these to draft narrative sections, summarise passages, and explain steps.
 *
 *  2. **Structured API** — `completeStructured` / `validateJsonAgainstSchema`
 *     for code that needs typed output (e.g. an `IntakeAgent` extracting
 *     facts/parties into a Zod-validated shape). Providers are free to use
 *     tool-use / JSON-mode / grammar-constrained decoding; the engine never
 *     sees the difference.
 *
 * The engine does not need real API keys for tests — `StubLlmProvider` provides
 * deterministic responses for unit tests and CI.
 */
import { z } from 'zod';

// ---------- Chat / text primitives ----------

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  /** Stop sequences. */
  stop?: string[];
  /** Sampling temperature. 0 = deterministic, 1 = creative. */
  temperature?: number;
  /** Max output tokens. */
  maxTokens?: number;
  /** Optional model override; defaults to `LlmProvider.defaultModel`. */
  model?: string;
}

export interface ChatUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface ChatResult {
  text: string;
  usage: ChatUsage;
  model: string;
}

// ---------- Structured-output primitives ----------

/**
 * The shape we ask the model to conform to. A Zod schema is the canonical
 * input; the engine also accepts a JSON Schema object so adapters can wrap
 * third-party schemas (e.g. from OpenAPI).
 */
export type JsonSchema =
  | z.ZodTypeAny
  | Record<string, unknown>;

export interface StructuredRequest {
  /** Schema the model output must conform to. */
  schema: JsonSchema;
  /** A short, human-readable name for the schema (used in tool descriptions). */
  schemaName: string;
  /** System prompt. */
  system?: string;
  /** User prompt. */
  user: string;
  /** Optional model override. */
  model?: string;
  /** Max output tokens for the model call (not the validation step). */
  maxTokens?: number;
}

export interface StructuredResult<T> {
  /** The parsed, schema-validated value. */
  value: T;
  /** Raw model text, useful for logging and audit. */
  raw: string;
  usage: ChatUsage;
  model: string;
}

// ---------- Streaming primitives ----------

export interface StreamChunk {
  /** Text delta. Empty `text` is allowed (heartbeat). */
  text: string;
  /** True for the final chunk in the stream. */
  done: boolean;
}

export interface StreamOptions {
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

// ---------- Provider interface ----------

export interface LlmProvider {
  readonly id: string;
  /** Default model id used when the caller does not specify one. */
  readonly defaultModel: string;

  /** Free-form chat completion. */
  chat(messages: ChatMessage[], opts?: ChatOptions): Promise<ChatResult>;

  /** Single-prompt text completion. Implemented in terms of `chat`. */
  completeText(prompt: string, opts?: ChatOptions): Promise<ChatResult>;

  /** Stream text completions chunk-by-chunk. */
  streamText(prompt: string, opts?: StreamOptions): AsyncIterable<StreamChunk>;

  /**
   * Generate output that conforms to `schema`. The returned promise resolves
   * to the parsed value; throws if the model output cannot be parsed or fails
   * schema validation. Implementations should retry on parse failure when
   * possible and surface a `SchemaValidationError` on final failure.
   */
  completeStructured<T = unknown>(request: StructuredRequest): Promise<StructuredResult<T>>;

  /**
   * Validate an arbitrary string against a JSON schema. Used as a defensive
   * check after streamed output or when callers supply partial JSON.
   */
  validateJsonAgainstSchema(input: string, schema: JsonSchema): { ok: true; value: unknown } | { ok: false; error: string };
}

// ---------- Stub provider (tests + offline) ----------

/**
 * A deterministic stub provider for tests and offline development.
 *
 * The stub holds a queue of canned responses. Each `chat` / `completeText`
 * pulls the next entry off the queue. When the queue is empty, the stub
 * returns a placeholder response derived from the prompt.
 *
 * Structured calls delegate to `StructuredLlmStub` (see below) so tests can
 * independently mock free-form and structured responses.
 */
export class StubLlmProvider implements LlmProvider {
  readonly id = 'stub';
  readonly defaultModel = 'stub-1';
  private readonly responses: string[];
  /** Optional canned JSON for `completeStructured`; otherwise parse last text. */
  private readonly structuredResponses: string[];

  constructor(responses: string[] = [], structuredResponses: string[] = []) {
    this.responses = responses;
    this.structuredResponses = structuredResponses;
  }

  async chat(messages: ChatMessage[]): Promise<ChatResult> {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    const text =
      this.responses.shift() ??
      `[STUB LLM reply to: ${lastUser?.content.slice(0, 60) ?? '(no input)'}…]`;
    return {
      text,
      model: this.defaultModel,
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }

  async completeText(prompt: string): Promise<ChatResult> {
    return this.chat([{ role: 'user', content: prompt }]);
  }

  async *streamText(prompt: string): AsyncIterable<StreamChunk> {
    const r = await this.completeText(prompt);
    // Emit the entire response as a single chunk. Real providers token-stream.
    yield { text: r.text, done: true };
  }

  async completeStructured<T = unknown>(request: StructuredRequest): Promise<StructuredResult<T>> {
    // Prefer a canned structured response. If none, fall back to the text queue.
    const raw =
      this.structuredResponses.shift() ??
      this.responses.shift() ??
      '{}';
    const parsed = this.validateJsonAgainstSchema(raw, request.schema);
    if (!parsed.ok) {
      throw new Error(`StubLlmProvider: structured output failed validation — ${parsed.error}`);
    }
    return {
      value: parsed.value as T,
      raw,
      usage: { inputTokens: 0, outputTokens: 0 },
      model: this.defaultModel,
    };
  }

  validateJsonAgainstSchema(
    input: string,
    schema: JsonSchema,
  ): { ok: true; value: unknown } | { ok: false; error: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(input);
    } catch (e) {
      return { ok: false, error: `invalid JSON: ${(e as Error).message}` };
    }
    if (schema instanceof z.ZodType) {
      const r = schema.safeParse(parsed);
      if (!r.success) {
        return { ok: false, error: r.error.message };
      }
      return { ok: true, value: r.data };
    }
    // JSON Schema objects — best-effort: accept any object that is not null.
    if (parsed === null || typeof parsed !== 'object') {
      return { ok: false, error: 'expected a JSON object' };
    }
    return { ok: true, value: parsed };
  }
}
