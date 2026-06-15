import { describe, it, expect } from 'vitest';
import { ok, toMcpContent, clamp01 } from '../src/result.js';
import { toToolError, notImplemented, isMcpErrorPayload } from '../src/errors.js';
import { ApiClientError } from '../src/api-client.js';
import { z } from 'zod';

describe('result envelope', () => {
  it('clamps confidence to [0, 1]', () => {
    expect(clamp01(-0.1)).toBe(0);
    expect(clamp01(0)).toBe(0);
    expect(clamp01(0.5)).toBe(0.5);
    expect(clamp01(1)).toBe(1);
    expect(clamp01(1.2)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  it('ok() builds a valid envelope with defaults', () => {
    const r = ok({ foo: 'bar' });
    expect(r.ok).toBe(true);
    expect(r.data).toEqual({ foo: 'bar' });
    expect(r.confidence).toBe(0.5);
    expect(r.warnings).toEqual([]);
  });

  it('ok() preserves explicit confidence and warnings', () => {
    const r = ok({ x: 1 }, { confidence: 0.9, warnings: ['a', 'b'], sources: [{ sourceId: 's1' }] });
    expect(r.confidence).toBe(0.9);
    expect(r.warnings).toEqual(['a', 'b']);
    expect(r.sources).toEqual([{ sourceId: 's1' }]);
  });

  it('toMcpContent returns isError=true for error envelopes', () => {
    const r = toMcpContent({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'no' },
      data: null,
      confidence: 0,
      warnings: [],
    });
    expect(r.isError).toBe(true);
    expect(r.content[0].type).toBe('text');
  });

  it('toMcpContent does not set isError for success', () => {
    const r = toMcpContent(ok({ x: 1 }));
    expect(r.isError).toBeUndefined();
  });
});

describe('toToolError', () => {
  it('maps an ApiClientError 404 to NOT_FOUND', () => {
    const e = new ApiClientError(404, 'not found', { error: 'gone' });
    const r = toToolError(e);
    expect(isMcpErrorPayload(r)).toBe(true);
    if (isMcpErrorPayload(r)) {
      expect(r.error.code).toBe('NOT_FOUND');
      expect(r.error.status).toBe(404);
      expect(r.error.details).toEqual({ error: 'gone' });
    }
  });

  it('maps an ApiClientError 401 to UNAUTHORIZED', () => {
    const e = new ApiClientError(401, 'unauth', null);
    const r = toToolError(e);
    if (isMcpErrorPayload(r)) {
      expect(r.error.code).toBe('UNAUTHORIZED');
    } else {
      throw new Error('expected error payload');
    }
  });

  it('maps an ApiClientError 403 to FORBIDDEN', () => {
    const r = toToolError(new ApiClientError(403, 'forbidden', null));
    if (isMcpErrorPayload(r)) expect(r.error.code).toBe('FORBIDDEN');
  });

  it('maps an ApiClientError 429 to RATE_LIMITED', () => {
    const r = toToolError(new ApiClientError(429, 'too many', null));
    if (isMcpErrorPayload(r)) expect(r.error.code).toBe('RATE_LIMITED');
  });

  it('maps a 5xx to UPSTREAM_UNAVAILABLE', () => {
    const r = toToolError(new ApiClientError(503, 'down', null));
    if (isMcpErrorPayload(r)) expect(r.error.code).toBe('UPSTREAM_UNAVAILABLE');
  });

  it('maps a 501 to NOT_IMPLEMENTED', () => {
    const r = toToolError(new ApiClientError(501, 'not impl', null));
    if (isMcpErrorPayload(r)) expect(r.error.code).toBe('NOT_IMPLEMENTED');
  });

  it('maps a Zod error to VALIDATION_ERROR with issues', () => {
    const result = z.object({ x: z.string() }).safeParse({ x: 1 });
    expect(result.success).toBe(false);
    if (!result.success) {
      const r = toToolError(result.error);
      if (isMcpErrorPayload(r)) {
        expect(r.error.code).toBe('VALIDATION_ERROR');
        expect(r.error.details).toBeDefined();
      } else {
        throw new Error('expected error payload');
      }
    }
  });

  it('maps a generic Error to INTERNAL_ERROR', () => {
    const r = toToolError(new Error('boom'));
    if (isMcpErrorPayload(r)) expect(r.error.code).toBe('INTERNAL_ERROR');
  });

  it('maps a timeout-style error to TIMEOUT', () => {
    const r = toToolError(new Error('aborted due to timeout'));
    if (isMcpErrorPayload(r)) expect(r.error.code).toBe('TIMEOUT');
  });

  it('handles a non-Error value', () => {
    const r = toToolError('string-error', 'fallback');
    if (isMcpErrorPayload(r)) expect(r.error.message).toBe('fallback');
  });

  it('notImplemented produces a structured payload', () => {
    const r = notImplemented('hukukos_x', 'not yet');
    if (isMcpErrorPayload(r)) {
      expect(r.error.code).toBe('NOT_IMPLEMENTED');
      expect(r.warnings[0]).toContain('not yet wired');
    } else {
      throw new Error('expected error payload');
    }
  });
});
