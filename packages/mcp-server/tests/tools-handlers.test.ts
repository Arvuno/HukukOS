/**
 * Tool handler tests with a mocked HukukosApiClient.
 *
 * Each test:
 *   - creates a fake `HukukosApiClient` whose `fetchImpl` returns a
 *     canned response
 *   - constructs a `ToolRegistry` and resolves the tool by name
 *   - asserts the structured envelope shape (ok/data/confidence/warnings)
 */
import { describe, it, expect, vi } from 'vitest';
import { ToolRegistry, registerAllTools } from '../src/tools/index.js';
import { HukukosApiClient } from '../src/api-client.js';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

interface MockResp {
  status: number;
  body: unknown;
}

function makeClient(responses: MockResp[]): { client: HukukosApiClient; fetch: ReturnType<typeof vi.fn> } {
  let i = 0;
  const fetch = vi.fn(async (_url: string, _init: RequestInit): Promise<Response> => {
    const r = responses[i++] ?? { status: 200, body: {} };
    return new Response(JSON.stringify(r.body), { status: r.status });
  });
  const client = new HukukosApiClient({
    apiUrl: 'http://api.test:8132',
    token: 'hkmcp_testtoken1234567890',
    orgId: null,
    timeoutMs: 5_000,
    fetchImpl: fetch as unknown as typeof fetch,
  });
  return { client, fetch };
}

const registry = new ToolRegistry();
registerAllTools(registry);

describe('Matter tools', () => {
  it('hukukos_create_matter returns id and status', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: VALID_UUID, status: 'intake', createdAt: '2026-06-07T00:00:00Z' } },
    ]);
    const tool = registry.get('hukukos_create_matter')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ title: 'Test' }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data).toMatchObject({ id: VALID_UUID, status: 'intake' });
      expect(r.confidence).toBe(1);
      expect(r.warnings).toEqual([]);
    }
  });

  it('hukukos_get_matter returns the matter detail', async () => {
    const { client } = makeClient([{ status: 200, body: { id: VALID_UUID, title: 'T', status: 'intake' } }]);
    const tool = registry.get('hukukos_get_matter')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ id: VALID_UUID }));
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.data as { id: string }).id).toBe(VALID_UUID);
  });

  it('hukukos_update_matter returns the updated matter', async () => {
    const { client } = makeClient([{ status: 200, body: { id: VALID_UUID, status: 'updated' } }]);
    const tool = registry.get('hukukos_update_matter')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ id: VALID_UUID, structuredDslJson: { foo: 1 } }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.data as { status: string }).status).toBe('updated');
  });
});

describe('Intake tools', () => {
  it('hukukos_classify_issue returns a runId and confidence', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: 'r1', matterId: VALID_UUID, status: 'running', workflow: 'classify', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z' } },
      { status: 200, body: { id: 'r1', matterId: VALID_UUID, status: 'completed', workflow: 'classify', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z', confidence: 0.7, outputSnapshot: { domain: 'is_hukuku' } } },
    ]);
    const tool = registry.get('hukukos_classify_issue')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ matterId: VALID_UUID }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.data as { runId: string }).runId).toBe('r1');
      expect((r.data as { output: { domain: string } | null }).output?.domain).toBe('is_hukuku');
      expect(r.confidence).toBe(0.7);
    }
  });

  it('hukukos_extract_facts returns outputSnapshot', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: 'r1', matterId: VALID_UUID, status: 'running', workflow: 'extract_facts', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z' } },
      { status: 200, body: { id: 'r1', matterId: VALID_UUID, status: 'completed', workflow: 'extract_facts', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z', outputSnapshot: { parties: ['A', 'B'] } } },
    ]);
    const tool = registry.get('hukukos_extract_facts')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ matterId: VALID_UUID }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.data as { output: { parties: string[] } }).output.parties).toEqual(['A', 'B']);
    }
  });

  it('hukukos_generate_missing_questions returns the questions', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: 'r1', matterId: VALID_UUID, status: 'running', workflow: 'missing_questions', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z' } },
      { status: 200, body: { id: 'r1', matterId: VALID_UUID, status: 'completed', workflow: 'missing_questions', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z', outputSnapshot: { questions: [{ id: 'q1', question: 'Tarih?' }] } } },
    ]);
    const tool = registry.get('hukukos_generate_missing_questions')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ matterId: VALID_UUID }));
    expect(r.ok).toBe(true);
  });
});

describe('Retrieval tools', () => {
  it('hukukos_search_legislation returns passages and citations', async () => {
    const { client } = makeClient([
      {
        status: 200,
        body: {
          matterId: VALID_UUID,
          query: 'q',
          passages: [{ sourceId: 'TBK-11', title: 'TBK m. 11', quote: 'Sözleşme serbestisi', score: 0.9 }],
        },
      },
    ]);
    const tool = registry.get('hukukos_search_legislation')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ matterId: VALID_UUID, query: 'sozlesme' }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.data as { passages: unknown[] }).passages).toHaveLength(1);
      expect(r.sources).toEqual([{ sourceId: 'TBK-11', locator: 'TBK m. 11', title: 'TBK m. 11' }]);
      expect(r.warnings.length).toBeGreaterThan(0);
    }
  });

  it('hukukos_search_precedents records a court-level warning', async () => {
    const { client } = makeClient([
      { status: 200, body: { matterId: VALID_UUID, query: 'qquery', passages: [] } },
    ]);
    const tool = registry.get('hukukos_search_precedents')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ matterId: VALID_UUID, query: 'qquery', courtLevel: 'supreme' }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.warnings.some((w) => w.includes('courtLevel'))).toBe(true);
    }
  });

  it('hukukos_retrieve_for_matter returns passages with hybrid strategy', async () => {
    const { client } = makeClient([
      { status: 200, body: { matterId: VALID_UUID, query: 'qquery', passages: [{ sourceId: 's1', quote: 'q' }] } },
    ]);
    const tool = registry.get('hukukos_retrieve_for_matter')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ matterId: VALID_UUID, query: 'qquery' }),
    );
    expect(r.ok).toBe(true);
  });

  it('hukukos_explain_sources returns a deterministic explanation with low confidence', async () => {
    const { client } = makeClient([
      { status: 200, body: { id: 'src1', code: 'TBK', name: 'TBK', sourceType: 'kanun', authority: 'TBMM', isActive: true } },
    ]);
    const tool = registry.get('hukukos_explain_sources')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ sourceId: 'src1' }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.confidence).toBe(0.3);
      expect(r.warnings.length).toBeGreaterThanOrEqual(2);
      expect((r.data as { explanation: { summary: string } }).explanation.summary).toContain('TBK');
    }
  });

  it('hukukos_explain_sources returns NOT_FOUND on 404', async () => {
    const { client } = makeClient([{ status: 404, body: { error: { code: 'NOT_FOUND' } } }]);
    const tool = registry.get('hukukos_explain_sources')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ sourceId: 'missing' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('NOT_FOUND');
  });
});

describe('Document tools', () => {
  it('hukukos_generate_petition_draft returns the new document', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: 'd1', matterId: VALID_UUID, documentType: 'dilekce', title: 'T', bodyJson: {} } },
    ]);
    const tool = registry.get('hukukos_generate_petition_draft')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ matterId: VALID_UUID, title: 'Dilekce' }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.data as { id: string }).id).toBe('d1');
    }
  });

  it('hukukos_validate_draft returns passed=true for completed runs without errors', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: 'r1', matterId: VALID_UUID, status: 'running', workflow: 'validate_draft', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z' } },
      { status: 200, body: { id: 'r1', matterId: VALID_UUID, status: 'completed', workflow: 'validate_draft', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z', errors: [] } },
    ]);
    const tool = registry.get('hukukos_validate_draft')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ matterId: VALID_UUID, documentId: VALID_UUID }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.data as { passed: boolean }).passed).toBe(true);
  });

  it('hukukos_export_document returns base64 with sizeBytes', async () => {
    const { client } = makeClient([
      { status: 200, body: { contentType: 'application/pdf', filename: 'dilekce.pdf', dataBase64: 'AABBCC' } },
    ]);
    const tool = registry.get('hukukos_export_document')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ documentId: VALID_UUID }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect((r.data as { sizeBytes: number }).sizeBytes).toBeGreaterThan(0);
      expect((r.data as { dataBase64: string }).dataBase64).toBe('AABBCC');
    }
  });
});

describe('Review tools', () => {
  it('hukukos_generate_evidence_checklist returns the run id', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: 'r1', matterId: VALID_UUID, status: 'running', workflow: 'evidence_checklist', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z' } },
      { status: 200, body: { id: 'r1', matterId: VALID_UUID, status: 'completed', workflow: 'evidence_checklist', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z', outputSnapshot: { items: [] } } },
    ]);
    const tool = registry.get('hukukos_generate_evidence_checklist')!;
    const r = await tool.handler(client as never, tool.inputSchema.parse({ matterId: VALID_UUID }));
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.data as { runId: string }).runId).toBe('r1');
  });

  it('hukukos_lawyer_review_notes records with confidence 1', async () => {
    const { client } = makeClient([
      { status: 201, body: { id: 'r1', matterId: VALID_UUID, status: 'completed', workflow: 'lawyer_review', persona: 'lawyer', createdAt: '2026-06-07T00:00:00Z' } },
    ]);
    const tool = registry.get('hukukos_lawyer_review_notes')!;
    const r = await tool.handler(
      client as never,
      tool.inputSchema.parse({ matterId: VALID_UUID, notes: 'Hukuki gorus notu.', decision: 'approve' }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.confidence).toBe(1);
      expect((r.data as { decision: string }).decision).toBe('approve');
    }
  });
});

describe('Registry dispatch', () => {
  it('returns NOT_FOUND for unknown tools', async () => {
    const { client } = makeClient([]);
    const r = await registry.call('hukukos_unknown', {}, client);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('NOT_FOUND');
  });

  it('returns VALIDATION_ERROR for ill-typed args', async () => {
    const { client } = makeClient([]);
    const r = await registry.call('hukukos_get_matter', { id: 'not-a-uuid' }, client);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('VALIDATION_ERROR');
  });

  it('catches handler exceptions', async () => {
    const { client } = makeClient([]);
    // Force the API to throw by passing a bogus config.
    const broken = new HukukosApiClient({
      apiUrl: 'http://x',
      token: null,
      orgId: null,
      timeoutMs: 1,
      fetchImpl: (() => {
        throw new Error('nope');
      }) as unknown as typeof fetch,
    });
    const r = await registry.call('hukukos_get_matter', { id: VALID_UUID }, broken);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      // It might surface as INTERNAL_ERROR (uncaught) or as UPSTREAM_ERROR (mapped).
      expect(['INTERNAL_ERROR', 'UPSTREAM_ERROR']).toContain(r.error.code);
    }
    void client;
  });
});
