/**
 * Typed error model for the MCP server.
 *
 * All errors returned from MCP tools go through `toToolError`. The
 * shape is stable so that downstream MCP hosts (Claude Desktop,
 * agents) can render them consistently.
 */
import type { ZodError } from 'zod';

export type McpErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'UPSTREAM_UNAVAILABLE'
  | 'UPSTREAM_ERROR'
  | 'TIMEOUT'
  | 'NOT_IMPLEMENTED'
  | 'INTERNAL_ERROR';

export interface McpErrorPayload {
  ok: false;
  error: {
    code: McpErrorCode;
    message: string;
    /** Free-form details (Zod issues, upstream error body, etc.). */
    details?: unknown;
    /** HTTP status if the error came from the API. */
    status?: number;
  };
  data: null;
  confidence: 0;
  warnings: string[];
}

/** Map an arbitrary error to a stable MCP error payload. */
export function toToolError(
  err: unknown,
  fallbackMessage = 'Unknown error',
): McpErrorPayload {
  if (isMcpErrorPayload(err)) return err;
  if (isApiClientError(err)) {
    const status = err.status;
    const code: McpErrorCode =
      status === 401
        ? 'UNAUTHORIZED'
        : status === 403
          ? 'FORBIDDEN'
          : status === 404
            ? 'NOT_FOUND'
            : status === 409
              ? 'CONFLICT'
              : status === 429
                ? 'RATE_LIMITED'
                : status === 501
                  ? 'NOT_IMPLEMENTED'
                  : status && status >= 500
                    ? 'UPSTREAM_UNAVAILABLE'
                    : 'UPSTREAM_ERROR';
    return {
      ok: false,
      error: {
        code,
        message: err.message,
        status,
        details: err.body,
      },
      data: null,
      confidence: 0,
      warnings: [],
    };
  }
  if (isZodError(err)) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Input failed validation',
        details: err.flatten(),
      },
      data: null,
      confidence: 0,
      warnings: [],
    };
  }
  if (err instanceof Error) {
    const isTimeout = /timeout|aborted/i.test(err.message);
    return {
      ok: false,
      error: {
        code: isTimeout ? 'TIMEOUT' : 'INTERNAL_ERROR',
        message: err.message || fallbackMessage,
      },
      data: null,
      confidence: 0,
      warnings: [],
    };
  }
  return {
    ok: false,
    error: { code: 'INTERNAL_ERROR', message: fallbackMessage },
    data: null,
    confidence: 0,
    warnings: [],
  };
}

export function isMcpErrorPayload(v: unknown): v is McpErrorPayload {
  return (
    typeof v === 'object' &&
    v !== null &&
    'ok' in v &&
    (v as { ok: unknown }).ok === false &&
    'error' in v
  );
}

export function isApiClientError(
  v: unknown,
): v is { status: number; message: string; body: unknown } {
  return (
    typeof v === 'object' &&
    v !== null &&
    'status' in v &&
    typeof (v as { status: unknown }).status === 'number' &&
    'message' in v
  );
}

export function isZodError(v: unknown): v is ZodError {
  return (
    typeof v === 'object' &&
    v !== null &&
    'issues' in v &&
    Array.isArray((v as { issues: unknown }).issues)
  );
}

/** Helper: create a NOT_IMPLEMENTED error for tools the API doesn't yet expose. */
export function notImplemented(tool: string, reason: string): McpErrorPayload {
  return {
    ok: false,
    error: {
      code: 'NOT_IMPLEMENTED',
      message: `${tool}: ${reason}`,
    },
    data: null,
    confidence: 0,
    warnings: [`${tool} is not yet wired to a HukukOS API endpoint`],
  };
}
