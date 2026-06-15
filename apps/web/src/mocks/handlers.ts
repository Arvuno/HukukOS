import { http, HttpResponse, delay } from 'msw';
import { matterFixtures } from './fixtures/matters';
import { citationFixtures } from './fixtures/citations';
import { documentFixtures } from './fixtures/documents';
import { sourceFixtures } from './fixtures/sources';
import { templateFixtures } from './fixtures/templates';
import { defaultSettings } from './fixtures/settings';
import { mcpTokenFixtures } from './fixtures/mcp-tokens';
import { addRun, getRun, listRunsForMatter, scheduleAdvance, startScriptedRun } from './state';
import { precedentHandlers } from './handlers/precedent';
import type {
  AgentRunT,
  PersonaT,
  StartAgentRunT,
} from '@/lib/api/schemas/agent-run';
import type {
  CreateLegalMatterT,
  IntakeRequestT,
  LegalMatterT,
} from '@/lib/api/schemas/matter';
import type { DocumentFormatT, DocumentVersionT } from '@/lib/api/schemas/document';

let settings = structuredClone(defaultSettings);
const mcpTokens = structuredClone(mcpTokenFixtures);

startScriptedRun();

const BASE =
  globalThis.location?.origin ??
  process.env['NEXT_PUBLIC_API_URL'] ??
  'http://localhost:8132';

export const handlers = [
  http.get(`${BASE}/health`, async () => {
    await delay(120);
    return HttpResponse.json({ status: 'ok', version: '0.2.0', uptime: 4242 });
  }),

  // ----- Matters --------------------------------------------------------

  http.get('*/v1/matters', async () => {
    await delay(200);
    return HttpResponse.json({ items: matterFixtures, nextCursor: null });
  }),

  http.post('*/v1/matters', async ({ request }) => {
    await delay(400);
    const body = (await request.json()) as Partial<CreateLegalMatterT> & { title: string };
    const created: LegalMatterT = {
      id: `mat_${Date.now().toString(36)}`,
      title: body.title,
      jurisdiction: body.jurisdiction ?? 'TR',
      domain: body.domain ?? null,
      workflowType: body.workflowType ?? null,
      status: body.status ?? 'draft',
      structuredDslJson: body.structuredDslJson ?? {},
      dslSchemaVersion: body.dslSchemaVersion ?? '1.0',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    matterFixtures.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get('*/v1/matters/:id', async ({ params }) => {
    await delay(200);
    const m = matterFixtures.find((x) => x.id === params['id']);
    if (!m) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Matter bulunamadı' }, { status: 404 });
    return HttpResponse.json(m);
  }),

  http.patch('*/v1/matters/:id', async ({ params, request }) => {
    await delay(200);
    const idx = matterFixtures.findIndex((x) => x.id === params['id']);
    if (idx < 0) {
      return HttpResponse.json({ code: 'NOT_FOUND', message: 'Matter bulunamadı' }, { status: 404 });
    }
    const body = (await request.json()) as Partial<CreateLegalMatterT>;
    const existing = matterFixtures[idx]!;
    const patched: LegalMatterT = {
      ...existing,
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.jurisdiction !== undefined ? { jurisdiction: body.jurisdiction } : {}),
      ...(body.domain !== undefined ? { domain: body.domain ?? null } : {}),
      ...(body.workflowType !== undefined ? { workflowType: body.workflowType ?? null } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.structuredDslJson !== undefined
        ? { structuredDslJson: { ...existing.structuredDslJson, ...body.structuredDslJson } }
        : {}),
      ...(body.dslSchemaVersion !== undefined ? { dslSchemaVersion: body.dslSchemaVersion } : {}),
      updatedAt: new Date().toISOString(),
    };
    matterFixtures[idx] = patched;
    return HttpResponse.json(patched);
  }),

  http.post('*/v1/matters/:id/intake', async ({ params, request }) => {
    await delay(220);
    const idx = matterFixtures.findIndex((x) => x.id === params['id']);
    if (idx < 0) {
      return HttpResponse.json({ code: 'NOT_FOUND', message: 'Matter bulunamadı' }, { status: 404 });
    }
    const body = (await request.json()) as IntakeRequestT;
    const existing = matterFixtures[idx]!;
    const intake = Array.isArray(existing.structuredDslJson['intake'])
      ? (existing.structuredDslJson['intake'] as unknown[])
      : [];
    const updated: LegalMatterT = {
      ...existing,
      structuredDslJson: {
        ...existing.structuredDslJson,
        ...(body.structuredDslJson ?? {}),
        intake: [...intake, { story: body.story, capturedAt: new Date().toISOString() }],
      },
      updatedAt: new Date().toISOString(),
    };
    matterFixtures[idx] = updated;
    return HttpResponse.json(updated);
  }),

  // ----- Agent runs -----------------------------------------------------

  http.get(`${BASE}/v1/matters/:id/agent-runs`, async ({ params }) => {
    await delay(180);
    return HttpResponse.json({ items: listRunsForMatter(String(params['id'])) });
  }),

  http.post(`${BASE}/v1/matters/:matterId/agent-runs`, async ({ params, request }) => {
    await delay(220);
    const body = (await request.json()) as StartAgentRunT;
    const now = new Date().toISOString();
    const matterId = String(params['matterId']);
    const run: AgentRunT = {
      id: `run_${Date.now().toString(36)}`,
      matterId,
      persona: body.persona as PersonaT,
      workflow: body.workflow,
      status: 'running',
      inputSnapshot: { capturedAt: now, value: body.input ?? {} },
      warnings: [],
      errors: [],
      confidence: 0,
      createdAt: now,
      startedAt: now,
      updatedAt: now,
      steps: [],
    };
    addRun(run);
    scheduleAdvance(run.id);
    return HttpResponse.json(run, { status: 202 });
  }),

  http.get(`${BASE}/v1/agent-runs/:id`, async ({ params }) => {
    await delay(140);
    const run = getRun(String(params['id']));
    if (!run) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Run bulunamadı' }, { status: 404 });
    return HttpResponse.json(run);
  }),

  // ----- Citations ------------------------------------------------------

  http.get(`${BASE}/v1/matters/:id/citations`, async ({ params }) => {
    await delay(180);
    return HttpResponse.json(citationFixtures[String(params['id'])] ?? []);
  }),

  // ----- Documents ------------------------------------------------------

  http.get(`${BASE}/v1/matters/:id/documents`, async ({ params }) => {
    await delay(200);
    return HttpResponse.json(documentFixtures.filter((d) => d.matterId === params['id']));
  }),

  http.get(`${BASE}/v1/documents/:id`, async ({ params }) => {
    await delay(180);
    const d = documentFixtures.find((x) => x.id === params['id']);
    if (!d) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Belge bulunamadı' }, { status: 404 });
    return HttpResponse.json(d);
  }),

  http.post(`${BASE}/v1/documents/:id/export`, async ({ request }) => {
    await delay(600);
    const body = (await request.json()) as { format: DocumentFormatT };
    return HttpResponse.json({
      url: `data:text/plain;charset=utf-8,Taslak%20(${body.format})`,
      format: body.format,
      expiresAt: new Date(Date.now() + 1000 * 60 * 5).toISOString(),
    });
  }),

  http.get(`${BASE}/v1/documents/:id/versions`, async () => {
    await delay(120);
    return HttpResponse.json([]);
  }),

  http.post(`${BASE}/v1/documents/:id/versions`, async ({ params, request }) => {
    await delay(220);
    const body = (await request.json()) as { bodyJson?: Record<string, unknown>; plainText?: string | null };
    const doc = documentFixtures.find((x) => x.id === params['id']);
    const nextVersion = doc ? doc.version + 1 : 1;
    const version: DocumentVersionT = {
      id: `ver_${Date.now().toString(36)}`,
      documentId: String(params['id']),
      version: nextVersion,
      bodyJson: body.bodyJson ?? {},
      plainText: body.plainText ?? null,
      createdAt: new Date().toISOString(),
    };
    return HttpResponse.json(version, { status: 201 });
  }),

  // ----- Sources --------------------------------------------------------

  http.get(`${BASE}/v1/sources`, async () => {
    await delay(160);
    return HttpResponse.json(sourceFixtures);
  }),

  http.get(`${BASE}/v1/sources/:id`, async ({ params }) => {
    await delay(160);
    const s = sourceFixtures.find((x) => x.id === params['id']);
    if (!s) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Kaynak bulunamadı' }, { status: 404 });
    return HttpResponse.json(s);
  }),

  // ----- Templates ------------------------------------------------------

  http.get(`${BASE}/v1/templates`, async () => {
    await delay(140);
    return HttpResponse.json(templateFixtures);
  }),

  // ----- Settings -------------------------------------------------------

  http.get(`${BASE}/v1/settings`, async () => {
    await delay(80);
    return HttpResponse.json(settings);
  }),

  http.patch(`${BASE}/v1/settings`, async ({ request }) => {
    await delay(160);
    const body = (await request.json()) as Record<string, unknown>;
    settings = {
      ...settings,
      ...body,
      notifications: { ...settings.notifications, ...((body['notifications'] as object) ?? {}) },
    };
    return HttpResponse.json(settings);
  }),

  // ----- MCP tokens -----------------------------------------------------

  http.get(`${BASE}/v1/mcp-tokens`, async () => {
    await delay(120);
    return HttpResponse.json(mcpTokens);
  }),

  http.post(`${BASE}/v1/mcp-tokens`, async ({ request }) => {
    await delay(220);
    const body = (await request.json()) as { label: string; scopes: string[] };
    const created = {
      id: `tok_${Date.now().toString(36)}`,
      label: body.label,
      prefix: `hkos_${Math.random().toString(36).slice(2, 6)}`,
      scopes: body.scopes,
      createdAt: new Date().toISOString(),
      secret: `hkos_${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`,
    };
    mcpTokens.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.delete(`${BASE}/v1/mcp-tokens/:id`, async ({ params }) => {
    await delay(140);
    const idx = mcpTokens.findIndex((t) => t.id === params['id']);
    if (idx < 0) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Token bulunamadı' }, { status: 404 });
    mcpTokens.splice(idx, 1);
    return new HttpResponse(null, { status: 204 });
  }),
  ...precedentHandlers,
];
