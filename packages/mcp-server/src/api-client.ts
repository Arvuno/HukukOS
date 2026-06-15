/**
 * Authenticated HTTP client for the HukukOS REST API.
 *
 * The MCP server is a thin pass-through: tools call methods on this
 * client, which in turn hit `/v1/*` on `@hukukos/api`. We never
 * duplicate business logic. The API handles:
 *   - auth (Bearer token, optional `X-Organization-Id`)
 *   - audit logging (every call)
 *   - rate limiting
 *   - org scoping
 *
 * This client is intentionally small and uses native `fetch` (Node 18+)
 * so it has no extra runtime dependencies.
 */
import type { CitationRef } from './result.js';

export interface HukukosApiClientConfig {
  apiUrl: string;
  token: string | null;
  orgId: string | null;
  timeoutMs: number;
  /** Optional fetch override (tests inject `vi.fn()`). */
  fetchImpl?: typeof fetch;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.body = body;
  }
}

export interface MatterSummary {
  id: string;
  title: string;
  status: string;
  jurisdiction?: string;
  domain?: string | null;
  workflowType?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MatterDetail extends MatterSummary {
  structuredDslJson: Record<string, unknown>;
  dslSchemaVersion: string;
  organizationId?: string | null;
  intakeStory?: string | null;
  events?: Array<{ id: string; kind: string; payload: unknown; createdAt: string }>;
}

export interface RetrievePassage {
  sourceId: string;
  title?: string;
  quote: string;
  score?: number;
  ref?: { source: string; number?: string; kind?: string; article?: string };
  locator?: string;
  retrievedAt?: string;
}

export interface RetrieveResponse {
  passages: RetrievePassage[];
  query: string;
  totalResults?: number;
  confidence?: number;
  warnings?: string[];
}

export interface DocumentSummary {
  id: string;
  matterId: string;
  documentType: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  latestVersion?: number;
}

export interface DocumentDetail extends DocumentSummary {
  bodyJson: Record<string, unknown>;
  plainText?: string | null;
  generatedFromSourcesJson: Array<{ sourceId: string; locator?: string; quote?: string }>;
  generatedFromEvidenceJson: Array<{ evidenceId: string; locator?: string }>;
  versions?: Array<{ version: number; createdAt: string; createdBy?: string }>;
}

export interface AgentRunSummary {
  id: string;
  matterId: string;
  persona: string;
  workflow: string;
  status: string;
  confidence?: number;
  warnings?: string[];
  errors?: unknown[];
  inputSnapshot?: unknown;
  outputSnapshot?: unknown;
  createdAt: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  updatedAt?: string;
  steps?: Array<{ id: string; kind: string; status: string; output?: unknown; startedAt?: string; finishedAt?: string }>;
}

export interface SourceSummary {
  id: string;
  code: string;
  name: string;
  sourceType: string;
  authority?: string | null;
  canonicalUrl?: string | null;
  isActive: boolean;
}

export interface TemplateSummary {
  id: string;
  title: string;
  domain?: string | null;
  description?: string | null;
}

export interface PaginatedList<T> {
  items: T[];
  cursor?: string | null;
}

export class HukukosApiClient {
  readonly config: HukukosApiClientConfig;

  constructor(cfg: HukukosApiClientConfig) {
    this.config = cfg;
  }

  // ------------------------- Internal helpers -------------------------

  private get fetchImpl(): typeof fetch {
    return this.config.fetchImpl ?? fetch;
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    const h: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
      'user-agent': `${this.config.apiUrl ? 'hukukos-mcp/0.1.0' : 'hukukos-mcp/0.1.0'}`,
    };
    if (this.config.token) h['authorization'] = `Bearer ${this.config.token}`;
    if (this.config.orgId) h['x-organization-id'] = this.config.orgId;
    return { ...h, ...(extra ?? {}) };
  }

  private async request<T>(
    method: string,
    path: string,
    init?: { body?: unknown; query?: Record<string, unknown> },
  ): Promise<T> {
    const url = new URL(this.config.apiUrl + path);
    if (init?.query) {
      for (const [k, v] of Object.entries(init.query)) {
        if (v === undefined || v === null) continue;
        if (Array.isArray(v)) {
          for (const item of v) url.searchParams.append(k, String(item));
        } else {
          url.searchParams.set(k, String(v));
        }
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    let res: Response;
    try {
      res = await this.fetchImpl(url.toString(), {
        method,
        headers: this.headers(),
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      throw new ApiClientError(
        0,
        err instanceof Error ? err.message : 'Network error',
        undefined,
      );
    }
    clearTimeout(timer);

    const text = await res.text();
    let parsed: unknown = undefined;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }
    if (!res.ok) {
      const message =
        typeof parsed === 'object' && parsed && 'error' in parsed
          ? (() => {
              const e = (parsed as { error?: unknown }).error;
              if (typeof e === 'object' && e && 'message' in e) {
                return String((e as { message?: unknown }).message);
              }
              return res.statusText;
            })()
          : res.statusText;
      throw new ApiClientError(res.status, message || `HTTP ${res.status}`, parsed);
    }
    return parsed as T;
  }

  // ------------------------- Matters -------------------------

  createMatter(body: {
    title: string;
    jurisdiction?: 'TR' | 'EU' | 'INTL';
    structuredDslJson?: Record<string, unknown>;
    dslSchemaVersion?: string;
    domain?: string;
    workflowType?: string;
    status?: string;
  }): Promise<MatterDetail> {
    return this.request<MatterDetail>('POST', '/v1/matters', { body });
  }

  getMatter(id: string): Promise<MatterDetail> {
    return this.request<MatterDetail>('GET', `/v1/matters/${encodeURIComponent(id)}`);
  }

  updateMatter(
    id: string,
    body: {
      structuredDslJson: Record<string, unknown>;
      dslSchemaVersion?: string;
      status?: string;
    },
  ): Promise<MatterDetail> {
    return this.request<MatterDetail>('PATCH', `/v1/matters/${encodeURIComponent(id)}`, {
      body,
    });
  }

  listMatters(query?: {
    status?: string;
    jurisdiction?: 'TR' | 'EU' | 'INTL';
    domain?: string;
    limit?: number;
    cursor?: string;
  }): Promise<PaginatedList<MatterSummary>> {
    return this.request<PaginatedList<MatterSummary>>('GET', '/v1/matters', { query });
  }

  intakeMatter(
    id: string,
    body: { story: string; structuredDslJson?: Record<string, unknown> },
  ): Promise<MatterDetail> {
    return this.request<MatterDetail>(
      'POST',
      `/v1/matters/${encodeURIComponent(id)}/intake`,
      { body },
    );
  }

  // ------------------------- Retrieval -------------------------

  retrieveForMatter(
    id: string,
    body: { query: string; limit?: number; sourceIds?: string[]; strategy?: 'hybrid' | 'lexical' | 'semantic' },
  ): Promise<RetrieveResponse & { matterId: string }> {
    return this.request('POST', `/v1/matters/${encodeURIComponent(id)}/retrieve`, { body });
  }

  // ------------------------- Documents -------------------------

  listDocuments(matterId: string): Promise<{ items: DocumentSummary[] }> {
    return this.request('GET', `/v1/matters/${encodeURIComponent(matterId)}/documents`);
  }

  getDocument(id: string): Promise<DocumentDetail> {
    return this.request('GET', `/v1/documents/${encodeURIComponent(id)}`);
  }

  createDocument(
    matterId: string,
    body: {
      documentType: string;
      title: string;
      bodyJson?: Record<string, unknown>;
      plainText?: string;
      generatedFromSourcesJson?: Array<{ sourceId: string; locator?: string; quote?: string }>;
      generatedFromEvidenceJson?: Array<{ evidenceId: string; locator?: string }>;
    },
  ): Promise<DocumentDetail> {
    return this.request('POST', `/v1/matters/${encodeURIComponent(matterId)}/documents`, {
      body,
    });
  }

  appendDocumentVersion(
    id: string,
    body: { bodyJson?: Record<string, unknown>; plainText?: string },
  ): Promise<{ id: string; version: number; createdAt: string }> {
    return this.request('POST', `/v1/documents/${encodeURIComponent(id)}/versions`, { body });
  }

  exportDocument(
    id: string,
    body: { format: 'docx' | 'pdf'; version?: number },
  ): Promise<{ contentType: string; filename: string; dataBase64: string }> {
    return this.request('POST', `/v1/documents/${encodeURIComponent(id)}/export`, { body });
  }

  // ------------------------- Agent runs -------------------------

  startAgentRun(
    matterId: string,
    body: {
      persona: 'citizen' | 'lawyer' | 'judge' | 'researcher';
      workflow: string;
      input?: unknown;
      config?: Record<string, unknown>;
    },
  ): Promise<AgentRunSummary> {
    return this.request('POST', `/v1/matters/${encodeURIComponent(matterId)}/agent-runs`, {
      body,
    });
  }

  getAgentRun(runId: string): Promise<AgentRunSummary & { steps: Array<{ id: string; kind: string; status: string; output?: unknown }> }> {
    return this.request('GET', `/v1/agent-runs/${encodeURIComponent(runId)}`);
  }

  // ------------------------- Sources & templates -------------------------

  listSources(query?: {
    sourceType?: string;
    isActive?: boolean;
    limit?: number;
  }): Promise<{ items: SourceSummary[] }> {
    return this.request('GET', '/v1/sources', { query });
  }

  getSource(id: string): Promise<SourceSummary> {
    return this.request('GET', `/v1/sources/${encodeURIComponent(id)}`);
  }

  listTemplates(): Promise<{ items: TemplateSummary[] }> {
    return this.request('GET', '/v1/templates');
  }

  getTemplate(id: string): Promise<TemplateSummary & { bodyJson?: Record<string, unknown> }> {
    return this.request('GET', `/v1/templates/${encodeURIComponent(id)}`);
  }

  // ------------------------- Health (for `dev` mode) -------------------------

  health(): Promise<{ status: string; uptime: number; version: string }> {
    return this.request('GET', '/health');
  }
}

// ------------------------- Citations helper -------------------------

/** Convert retrieve passages to flat `CitationRef[]` for the result envelope. */
export function passagesToCitations(passages: RetrievePassage[]): CitationRef[] {
  return passages.map((p) => ({
    sourceId: p.sourceId,
    locator: p.locator ?? p.ref?.article ?? p.title,
    title: p.title,
  }));
}
