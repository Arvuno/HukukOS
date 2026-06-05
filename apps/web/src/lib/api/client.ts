import type { z, ZodType } from 'zod';

const BASE = (typeof window !== 'undefined' ? window.location.origin : process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:8132');

/** Public so other modules (e.g. agent-runs.eventsUrl) can build absolute URLs against the same origin. */
export const getApiBase = (): string => BASE;

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    public details?: Record<string, unknown>,
  ) {
    super(`ApiClientError ${status} ${code}`);
    this.name = 'ApiClientError';
  }
}

export interface RequestOptions {
  signal?: AbortSignal;
  query?: Record<string, string | number | boolean | undefined>;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(path.replace(/^\//, ''), `${BASE}/`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

export async function request<TSchema extends ZodType>(
  schema: TSchema,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  opts: RequestOptions = {},
): Promise<z.infer<TSchema>> {
  const url = buildUrl(path, opts.query);
  const init: RequestInit = {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: opts.signal,
  };

  const res = await fetch(url, init);
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { code?: string; message?: string; details?: Record<string, unknown> };
    throw new ApiClientError(res.status, json.code ?? 'UNKNOWN', json.details);
  }
  if (res.status === 204) return undefined as z.infer<TSchema>;
  const data = await res.json();
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new ApiClientError(500, 'SCHEMA_MISMATCH', { issues: parsed.error.issues });
  }
  return parsed.data;
}
