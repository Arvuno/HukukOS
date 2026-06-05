import { http, HttpResponse, delay } from 'msw';
import { matterFixtures } from './fixtures/matters';
import { citationFixtures } from './fixtures/citations';
import { documentFixtures } from './fixtures/documents';
import { sourceFixtures } from './fixtures/sources';
import { templateFixtures } from './fixtures/templates';
import { defaultSettings } from './fixtures/settings';
import { mcpTokenFixtures } from './fixtures/mcp-tokens';
import { getRun, listRunsForMatter, startScriptedRun } from './state';

let settings = structuredClone(defaultSettings);
const mcpTokens = structuredClone(mcpTokenFixtures);

startScriptedRun();

const BASE = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:8132';

export const handlers = [
  http.get(`${BASE}/health`, async () => {
    await delay(120);
    return HttpResponse.json({ status: 'ok', version: '0.2.0', uptime: 4242 });
  }),

  http.get(`${BASE}/matters`, async () => {
    await delay(200);
    return HttpResponse.json(matterFixtures);
  }),

  http.post(`${BASE}/matters`, async ({ request }) => {
    await delay(400);
    const body = (await request.json()) as { title: string; workflowType: string; domain: string };
    const created = {
      id: `mat_${Date.now().toString(36)}`,
      title: body.title,
      status: 'draft' as const,
      workflowType: body.workflowType,
      domain: body.domain,
      jurisdiction: 'TR' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      parties: [],
      facts: [],
    };
    matterFixtures.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get(`${BASE}/matters/:id`, async ({ params }) => {
    await delay(200);
    const m = matterFixtures.find((x) => x.id === params['id']);
    if (!m) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Matter bulunamadı' }, { status: 404 });
    return HttpResponse.json(m);
  }),

  http.get(`${BASE}/matters/:id/agent-runs`, async ({ params }) => {
    await delay(180);
    return HttpResponse.json(listRunsForMatter(String(params['id'])));
  }),

  http.get(`${BASE}/agent-runs/:id`, async ({ params }) => {
    await delay(140);
    const run = getRun(String(params['id']));
    if (!run) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Run bulunamadı' }, { status: 404 });
    return HttpResponse.json(run);
  }),

  http.post(`${BASE}/agent-runs/:id/advance`, async ({ params, request }) => {
    await delay(200);
    const run = getRun(String(params['id']));
    if (!run) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Run bulunamadı' }, { status: 404 });
    const body = (await request.json()) as { stepId: string; action: 'approve' | 'reject' | 'edit' | 'skip' };
    const step = run.steps.find((s) => s.id === body.stepId);
    if (!step) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Step bulunamadı' }, { status: 404 });
    step.status = 'complete';
    const idx = run.steps.indexOf(step);
    const next = run.steps[idx + 1];
    if (next) {
      next.status = 'running';
      next.startedAt = new Date().toISOString();
    } else {
      run.status = 'complete';
    }
    return HttpResponse.json(run);
  }),

  http.get(`${BASE}/matters/:id/citations`, async ({ params }) => {
    await delay(180);
    return HttpResponse.json(citationFixtures[String(params['id'])] ?? []);
  }),

  http.get(`${BASE}/matters/:id/documents`, async ({ params }) => {
    await delay(200);
    return HttpResponse.json(documentFixtures.filter((d) => d.matterId === params['id']));
  }),

  http.get(`${BASE}/documents/:id`, async ({ params }) => {
    await delay(180);
    const d = documentFixtures.find((x) => x.id === params['id']);
    if (!d) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Belge bulunamadı' }, { status: 404 });
    return HttpResponse.json(d);
  }),

  http.post(`${BASE}/documents/:id/export`, async ({ request }) => {
    await delay(600);
    const body = (await request.json()) as { format: 'docx' | 'pdf' | 'html' };
    return HttpResponse.json({
      url: `data:text/plain;charset=utf-8,Taslak%20(${body.format})`,
      format: body.format,
      expiresAt: new Date(Date.now() + 1000 * 60 * 5).toISOString(),
    });
  }),

  http.get(`${BASE}/sources`, async () => {
    await delay(160);
    return HttpResponse.json(sourceFixtures);
  }),

  http.get(`${BASE}/sources/:id`, async ({ params }) => {
    await delay(160);
    const s = sourceFixtures.find((x) => x.id === params['id']);
    if (!s) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Kaynak bulunamadı' }, { status: 404 });
    return HttpResponse.json(s);
  }),

  http.get(`${BASE}/templates`, async () => {
    await delay(140);
    return HttpResponse.json(templateFixtures);
  }),

  http.get(`${BASE}/settings`, async () => {
    await delay(80);
    return HttpResponse.json(settings);
  }),

  http.patch(`${BASE}/settings`, async ({ request }) => {
    await delay(160);
    const body = (await request.json()) as Record<string, unknown>;
    settings = { ...settings, ...body, notifications: { ...settings.notifications, ...((body['notifications'] as object) ?? {}) } };
    return HttpResponse.json(settings);
  }),

  http.get(`${BASE}/mcp-tokens`, async () => {
    await delay(120);
    return HttpResponse.json(mcpTokens);
  }),

  http.post(`${BASE}/mcp-tokens`, async ({ request }) => {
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

  http.delete(`${BASE}/mcp-tokens/:id`, async ({ params }) => {
    await delay(140);
    const idx = mcpTokens.findIndex((t) => t.id === params['id']);
    if (idx < 0) return HttpResponse.json({ code: 'NOT_FOUND', message: 'Token bulunamadı' }, { status: 404 });
    mcpTokens.splice(idx, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
