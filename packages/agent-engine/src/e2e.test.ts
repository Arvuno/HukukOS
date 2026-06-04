/**
 * End-to-end workflow test.
 *
 * Exercises the full chain:
 *   Citizen story → DSL → missing questions → retrieval → draft skeleton
 *                 → validation warnings.
 *
 * Both the LLM and the RAG pipeline are mocked. The mock LLM produces
 * deterministic structured output per call, so the test is hermetic and
 * runs without API keys.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { z } from 'zod';
import { asMatterId } from '@hukukos/legal-dsl';
import { createLogger } from '@hukukos/observability';

import { StubLlmProvider } from './provider.js';
import { AgentEngine, type RunRequest } from './engine.js';
import {
  createBundledWorkflowRegistry,
  createBuiltInToolRegistry,
  IntakeExtractionSchema,
  IssueClassificationSchema,
  EvidenceChecklistSchema,
  PetitionDraftSchema,
  ValidationReportSchema,
  CitizenStoryWorkflow,
} from './workflows/index.js';
import { InMemoryAgentRunStore } from './run.js';
import { resetIdCounters } from './run.js';
import type { StructuredResult } from './provider.js';

/**
 * Build a stub LLM that returns the right structured output for each
 * call. The engine calls the LLM once per LLM step in the workflow, in
 * order. We pre-compute the JSON for each step.
 */
function buildMockLlm(opts: { draftHasUnsupportedClaim?: boolean } = {}): StubLlmProvider {
  const extraction: z.infer<typeof IntakeExtractionSchema> = {
    facts: [
      {
        kind: 'event',
        summary: 'Telefonla günde 5-6 kez arandım',
        narrative: 'Mart 2026 başından itibaren X bankası tarafından günde 5-6 kez aranıyorum.',
        occurredAt: '2026-03-01T00:00:00.000Z',
        location: 'Ankara',
        asserted: true,
        agentConfidence: 0.85,
      },
      {
        kind: 'communication',
        summary: 'İYS\'e çıkış yaptım',
        narrative: '07.03.2026 tarihinde İYS üzerinden iletişim tercihlerimi güncelledim.',
        occurredAt: '2026-03-07T00:00:00.000Z',
        asserted: true,
        agentConfidence: 0.9,
      },
    ],
    parties: [
      {
        role: 'claimant',
        kind: 'natural_person',
        displayName: 'Ayşe Yılmaz',
        isSelf: true,
      },
      {
        role: 'respondent',
        kind: 'legal_entity',
        displayName: 'X Bankası A.Ş.',
        isSelf: false,
        notes: 'Müşteri temsilcisi tarafından aranıyor.',
      },
    ],
    evidence: [
      {
        type: 'screenshot',
        label: 'İYS tercih ekran görüntüsü',
        agentConfidence: 0.9,
      },
    ],
    desiredOutcome: 'İletişim tercihlerime saygı gösterilmesini ve aramaların durdurulmasını istiyorum.',
    agentConfidence: 0.85,
  };

  const classification: z.infer<typeof IssueClassificationSchema> = {
    primaryDomain: 'commercial_electronic_communication',
    secondaryDomains: ['consumer_law'],
    issues: [
      {
        code: 'iys_opt_out_violation',
        title: 'İYS opt-out ihlali',
        description: 'İYS kaydına rağmen ticari elektronik iletişim devam ediyor.',
        agentConfidence: 0.85,
      },
    ],
    workflowType: 'btk_iys_complaint',
    agentConfidence: 0.85,
  };

  const evidence: z.infer<typeof EvidenceChecklistSchema> = {
    items: [
      {
        category: 'communication',
        label: 'İYS tercih güncelleme ekran görüntüsü',
        priority: 0,
        required: true,
        rationale: 'İYS çıkışı yapıldığının kanıtı için zorunlu.',
      },
      {
        category: 'transaction_record',
        label: 'Çağrı dökümü (son 30 gün)',
        priority: 10,
        required: true,
        rationale: 'İhlalin sıklığını gösterir.',
      },
    ],
    agentConfidence: 0.8,
  };

  const draft: z.infer<typeof PetitionDraftSchema> = {
    templateId: 'tr-dilekce-genel',
    sections: [
      {
        id: 'sec_header',
        type: 'header',
        title: 'Bilgi Teknolojileri ve İletişim Kurumuna',
        body: 'Bilgi Teknolojileri ve İletişim Kurumu (BTK)\nBilgi ve İletişim Teknolojileri Başkanlığı',
        ordinal: 0,
        refersToFactIds: [],
        refersToClaimIds: [],
        refersToLegalSourceIds: [],
        refersToPrecedentIds: [],
        refersToEvidenceIds: [],
        required: true,
        unsupportedClaims: [],
      },
      {
        id: 'sec_parties',
        type: 'parties',
        title: 'Taraflar',
        body: 'Başvurucu: Ayşe Yılmaz (TCKN: …)\nKarşı taraf: X Bankası A.Ş.',
        ordinal: 1,
        refersToFactIds: [],
        refersToClaimIds: [],
        refersToLegalSourceIds: [],
        refersToPrecedentIds: [],
        refersToEvidenceIds: [],
        required: true,
        unsupportedClaims: [],
      },
      {
        id: 'sec_facts',
        type: 'facts',
        title: 'Olaylar',
        body: 'Mart 2026 başından itibaren X Bankası tarafından günde 5-6 kez aranmaktayım. 07.03.2026 tarihinde İYS üzerinden iletişim tercihlerimi güncellemiş olmama rağmen aramalar devam etmektedir.',
        ordinal: 2,
        refersToFactIds: [],
        refersToClaimIds: [],
        refersToLegalSourceIds: [],
        refersToPrecedentIds: [],
        refersToEvidenceIds: [],
        required: true,
        unsupportedClaims: [],
      },
      {
        id: 'sec_basis',
        type: 'legal_basis',
        title: 'Hukuki Dayanaklar',
        body: '6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun m. 6; İYS Yönetmeliği m. 12.',
        ordinal: 3,
        refersToFactIds: [],
        refersToClaimIds: [],
        refersToLegalSourceIds: ['src_6563_6'],
        refersToPrecedentIds: [],
        refersToEvidenceIds: [],
        required: true,
        unsupportedClaims: [],
      },
      {
        id: 'sec_request',
        type: 'request',
        title: 'Talep',
        body: 'Yukarıda açıklanan nedenlerle karşı taraf hakkında 6563 sayılı Kanun m. 11 uyarınca idari yaptırım uygulanmasını ve iletişim tercihlerime saygı gösterilmesini arz ve talep ederim.',
        ordinal: 4,
        refersToFactIds: [],
        refersToClaimIds: [],
        refersToLegalSourceIds: [],
        refersToPrecedentIds: [],
        refersToEvidenceIds: [],
        required: true,
        unsupportedClaims: opts.draftHasUnsupportedClaim ? ['Karşı taraf kasıtlı olarak aramaktadır.'] : [],
      },
    ],
    agentConfidence: 0.75,
  };

  const validation: z.infer<typeof ValidationReportSchema> = {
    issues: [
      {
        severity: 'warning',
        category: 'unsupported_claim',
        message: '"Kasıtlı" ifadesi için doğrudan bir kanıt yok; nötr ifade tercih edin.',
        sectionOrdinal: 4,
        mitigation: '"Karşı taraf tarafından" gibi nötr bir ifadeye çevirin.',
      },
      {
        severity: 'warning',
        category: 'missing_fact',
        message: 'Çağrı dökümü ve İYS ekran görüntüsü ekte sunulmalıdır.',
        mitigation: 'Eksik delilleri ekleyin.',
      },
      {
        severity: 'info',
        category: 'citation_grounding',
        message: 'İYS Yönetmeliği m. 12 atfı getirilen mevzuatta doğrulanmalıdır.',
        sectionOrdinal: 3,
      },
    ],
    isSafeToShip: false,
    agentConfidence: 0.85,
  };

  // The engine calls the LLM once per LLM step in the workflow. The order
  // matches `CitizenStoryWorkflow.steps` filtered by `invoke: 'llm'`:
  //   1. intake
  //   2. classify
  //   3. evidence
  //   4. ground
  //   5. validate
  const structuredQueue: string[] = [
    JSON.stringify(extraction),
    JSON.stringify(classification),
    JSON.stringify(evidence),
    JSON.stringify(draft),
    JSON.stringify(validation),
  ];

  // StubLlmProvider's `completeStructured` pulls from `structuredResponses`
  // first. We also push empty text responses to satisfy any free-form call.
  return new StubLlmProvider(
    [], // no free-form text responses
    structuredQueue,
  );
}

/** Convenience: silence validation errors thrown by `validateJsonAgainstSchema`
 *  when JSON.parse throws. */
function _ignore(..._: unknown[]): void {
  // intentionally empty
}
void _ignore;

describe('AgentEngine — citizen story E2E workflow', () => {
  beforeEach(() => {
    resetIdCounters();
  });

  it('runs the full chain: story → DSL → missing questions → retrieval → draft → validation warnings', async () => {
    const llm = buildMockLlm();
    const workflows = createBundledWorkflowRegistry();
    const tools = createBuiltInToolRegistry();
    const store = new InMemoryAgentRunStore();
    const logger = createLogger({ service: 'agent-engine-test', level: 'silent' });

    const engine = new AgentEngine({
      llm,
      tools,
      workflows,
      store,
      logger,
      deterministicIds: true,
    });

    const events: string[] = [];
    engine.subscribe((e) => events.push(e.type));

    const req: RunRequest = {
      matterId: asMatterId('mtr_test_e2e_0001'),
      persona: 'citizen_assistant',
      workflow: 'citizen-story',
      input: {
        rawInput:
          'Mart 2026\'dan bu yana X Bankası tarafından günde 5-6 kez aranıyorum. 7 Mart\'ta İYS\'ten çıkış yaptım ama hâlâ arıyorlar.',
        desiredOutcome: 'Bu aramaların durdurulmasını istiyorum.',
        language: 'tr',
        channel: 'web',
        submitterKind: 'citizen',
        submittedAt: '2026-06-04T00:00:00.000Z',
        containsPII: true,
        metadata: {},
      },
    };

    const r = await engine.run(req);
    expect(r.ok).toBe(true);
    if (!r.ok) return;

    // ----- Run-level assertions -----
    expect(r.value.status).toBe('succeeded');
    expect(r.value.persona).toBe('citizen_assistant');
    expect(r.value.workflow).toBe('citizen-story');
    expect(r.value.steps.length).toBe(CitizenStoryWorkflow.steps.length);

    // ----- Step ordering -----
    const stepIds = r.value.steps.map((s) => s.kind);
    expect(stepIds).toEqual([
      'intake',
      'clarify',
      'classify',
      'classify',
      'evidence_check',
      'retrieve',
      'retrieve',
      'draft',
      'draft',
      'validate',
      'intake', // finalize
    ]);

    // ----- All steps succeeded -----
    for (const step of r.value.steps) {
      expect(step.status, `step ${step.id} (${step.label}) failed: ${step.error}`).toBe('succeeded');
    }

    // ----- Step outputs are populated -----
    const intakeStep = r.value.steps.find((s) => s.label.includes('Hikâyeyi anla'));
    expect(intakeStep).toBeDefined();
    expect(intakeStep?.output).toBeDefined();

    // ----- Missing questions surfaced -----
    const missingStep = r.value.steps.find((s) => s.label.includes('Eksik bilgileri'));
    expect(missingStep).toBeDefined();
    const missingOut = missingStep?.output as { questions: Array<{ prompt: string }> };
    // Either questions list is present (potentially empty if intake was rich).
    expect(Array.isArray(missingOut.questions)).toBe(true);

    // ----- Classification surfaced a domain and authorities -----
    const classifyStep = r.value.steps.find((s) => s.label.includes('Hukuk alanını sınıflandır'));
    expect(classifyStep).toBeDefined();

    const routeStep = r.value.steps.find((s) => s.label.includes('Başvuru kurumlarını öner'));
    expect(routeStep).toBeDefined();

    // ----- Retrieval happened -----
    const statStep = r.value.steps.find((s) => s.label.includes('Mevzuat adaylarını'));
    const precStep = r.value.steps.find((s) => s.label.includes('İçtihat adaylarını'));
    expect(statStep).toBeDefined();
    expect(precStep).toBeDefined();

    // ----- Draft skeleton produced -----
    const skelStep = r.value.steps.find((s) => s.label.includes('Şablonu seç'));
    const groundStep = r.value.steps.find((s) => s.label.includes('Dilekçe taslağını üret'));
    expect(skelStep).toBeDefined();
    expect(groundStep).toBeDefined();

    // ----- Validation surfaced warnings -----
    const validateStep = r.value.steps.find((s) => s.label.includes('Taslağı doğrula'));
    expect(validateStep).toBeDefined();
    const validateOut = validateStep?.output as { issues: Array<{ severity: string; message: string }>; isSafeToShip: boolean };
    expect(validateOut.issues.length).toBeGreaterThan(0);
    expect(validateOut.issues.some((i) => i.severity === 'warning')).toBe(true);
    expect(validateOut.isSafeToShip).toBe(false);

    // ----- Event stream -----
    expect(events).toContain('run:created');
    expect(events).toContain('run:status');
    expect(events).toContain('step:started');
    expect(events).toContain('step:completed');
    expect(events).toContain('run:finished');
    // The "run:finished" event should be the last emitted event.
    expect(events[events.length - 1]).toBe('run:finished');

    // ----- Run is persisted in the store -----
    const stored = await store.get(r.value.id);
    expect(stored).toBeDefined();
    expect(stored?.status).toBe('succeeded');

    // ----- Confidence is computed (0..1) -----
    expect(r.value.confidence).toBeGreaterThan(0);
    expect(r.value.confidence).toBeLessThanOrEqual(1);
  });

  it('refuses to run a workflow that the persona is not allowed to drive', async () => {
    const llm = buildMockLlm();
    const workflows = createBundledWorkflowRegistry();
    const tools = createBuiltInToolRegistry();
    const store = new InMemoryAgentRunStore();
    const logger = createLogger({ service: 'agent-engine-test', level: 'silent' });
    const engine = new AgentEngine({ llm, tools, workflows, store, logger });

    const r = await engine.run({
      matterId: asMatterId('mtr_test_p_0001'),
      persona: 'citizen_assistant', // not allowed for lawyer-review
      workflow: 'lawyer-review',
      input: { rawInput: 'test' },
    });
    expect(r.ok).toBe(false);
  });

  it('returns WORKFLOW_NOT_FOUND for an unknown workflow id', async () => {
    const llm = buildMockLlm();
    const workflows = createBundledWorkflowRegistry();
    const tools = createBuiltInToolRegistry();
    const store = new InMemoryAgentRunStore();
    const logger = createLogger({ service: 'agent-engine-test', level: 'silent' });
    const engine = new AgentEngine({ llm, tools, workflows, store, logger });

    const r = await engine.run({
      matterId: asMatterId('mtr_test_x_0001'),
      persona: 'citizen_assistant',
      workflow: 'no-such-workflow',
      input: { rawInput: 'test' },
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(String((r.error as { code?: string }).code ?? '')).toBe('WORKFLOW_NOT_FOUND');
    }
  });
});

// ---------- Provider tests (no engine) ----------

describe('StubLlmProvider', () => {
  it('returns canned structured output and validates it against a Zod schema', async () => {
    const stub = new StubLlmProvider([], [JSON.stringify({ ok: true, count: 3 })]);
    const r: StructuredResult<{ ok: boolean; count: number }> = await stub.completeStructured({
      schema: z.object({ ok: z.boolean(), count: z.number() }),
      schemaName: 'Test',
      user: 'hi',
    });
    expect(r.value.ok).toBe(true);
    expect(r.value.count).toBe(3);
    expect(r.model).toBe('stub-1');
  });

  it('throws when structured output does not match the schema', async () => {
    const stub = new StubLlmProvider([], [JSON.stringify({ not_ok: 'yes' })]);
    await expect(
      stub.completeStructured({
        schema: z.object({ ok: z.boolean() }),
        schemaName: 'Test',
        user: 'hi',
      }),
    ).rejects.toThrow();
  });

  it('rejects invalid JSON in validateJsonAgainstSchema', () => {
    const stub = new StubLlmProvider();
    const r = stub.validateJsonAgainstSchema('not json', z.object({}));
    expect(r.ok).toBe(false);
  });

  it('accepts well-formed JSON that matches the schema', () => {
    const stub = new StubLlmProvider();
    const r = stub.validateJsonAgainstSchema('{"x": 1}', z.object({ x: z.number() }));
    expect(r.ok).toBe(true);
  });

  it('streamText yields at least one chunk with the model output', async () => {
    const stub = new StubLlmProvider(['streamed hello']);
    const chunks: string[] = [];
    for await (const c of stub.streamText('hi')) {
      chunks.push(c.text);
    }
    expect(chunks.join('')).toBe('streamed hello');
  });
});
