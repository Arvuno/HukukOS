/**
 * End-to-end composite workflow.
 *
 * CitizenStoryWorkflow runs the full chain in a single `AgentRun`:
 *
 *   user story
 *      → intake         (raw text → structured DSL)
 *      → classify       (domain + workflow + authority candidates)
 *      → evidence-check (prioritised evidence checklist)
 *      → retrieval      (RAG: statutes + precedents)
 *      → draft          (petition sections grounded in sources)
 *      → validate       (unsupported claims, missing facts, …)
 *      → finalize       (composite output snapshot)
 *
 * This is the canonical E2E test target and the default flow for citizens
 * who do not want to micromanage individual workflows.
 *
 * Personas: `citizen_assistant` and `lawyer_co_pilot`. The persona field
 * controls how chatty the prompts are and how much detail is exposed; for
 * the citizen variant the engine is configured to surface missing-question
 * questions prominently.
 */
import { z } from 'zod';
import type { WorkflowDefinition } from '../workflow.js';

const E2EIntakeSchema = z.object({
  facts: z.array(z.object({ summary: z.string() }).passthrough()).default([]),
  parties: z.array(z.object({ role: z.string() }).passthrough()).default([]),
  evidence: z.array(z.object({ label: z.string() }).passthrough()).default([]),
  desiredOutcome: z.string().optional(),
  summary: z.string().default(''),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});

const E2EClassificationSchema = z.object({
  primaryDomain: z.string().default('other'),
  workflowType: z.string().default('unspecified'),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});

const E2EEvidenceSchema = z.object({
  items: z.array(z.object({ label: z.string(), priority: z.number().default(50) }).passthrough()).default([]),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});

const E2EDraftSchema = z.object({
  templateId: z.string(),
  sections: z.array(z.object({ title: z.string(), body: z.string(), ordinal: z.number() }).passthrough()),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});

const E2EValidationSchema = z.object({
  issues: z.array(z.object({ severity: z.string(), message: z.string() }).passthrough()).default([]),
  isSafeToShip: z.boolean().default(false),
  agentConfidence: z.number().min(0).max(1).default(0.5),
});

export const CitizenStoryWorkflow: WorkflowDefinition = {
  id: 'citizen-story',
  description:
    'End-to-end workflow: citizen story → DSL → missing questions → retrieval → draft → validation warnings.',
  personas: ['citizen_assistant', 'lawyer_co_pilot'],
  defaults: {
    temperature: 0.2,
    maxPassages: 5,
  },
  steps: [
    {
      id: 'intake',
      kind: 'intake',
      label: 'Hikâyeyi anla',
      invoke: 'llm',
      system:
        'Sen HukukOS için çalışan bir hukuk asistanısın. Vatandaşın serbest metinle anlattığı ' +
        'olayı yapılandırılmış Legal DSL öğelerine ayır. Olayları kronolojik sırayla, tarafları ' +
        'ayrı ayrı ve eksiksiz yaz. Yorum katma; sadece metinde geçen bilgileri yapılandır.',
      prompt:
        'Aşağıdaki vatandaş anlatımını Legal DSL alanlarına ayır:\n\n' +
        '"""\n{{input.rawInput}}\n"""\n\n' +
        'İstenen sonuç (kullanıcının kendi cümleleriyle, opsiyonel): {{input.desiredOutcome}}\n\n' +
        'Yalnızca JSON üret.',
      schema: E2EIntakeSchema,
      schemaName: 'E2EIntake',
      temperature: 0.1,
      maxTokens: 1200,
      tags: ['ui:progress', 'audience:user', 'phase:intake'],
    },
    {
      id: 'missing',
      kind: 'clarify',
      label: 'Eksik bilgileri tespit et',
      invoke: 'tool',
      tool: 'detect-missing-fields',
      input: { extraction: '{{steps.intake}}' },
      tags: ['ui:progress', 'audience:user', 'phase:intake'],
    },
    {
      id: 'classify',
      kind: 'classify',
      label: 'Hukuk alanını sınıflandır',
      invoke: 'llm',
      system:
        'Sen HukukOS sınıflandırma asistanısın. Eldeki yapılandırılmış bilgiye bakarak ana ' +
        'hukuk alanını, olası hukuki mesele kodlarını ve iş akışı türünü belirle. Emin olmadığın ' +
        'yerlerde agentConfidence\'ı düşük tut. Yorum katma.',
      prompt:
        'Aşağıdaki yapılandırılmış bilgiye göre sınıflandırma üret:\n\n{{steps.intake}}\n\n' +
        'Yalnızca JSON üret.',
      schema: E2EClassificationSchema,
      schemaName: 'E2EClassification',
      temperature: 0.1,
      maxTokens: 600,
      tags: ['ui:progress', 'audience:user', 'phase:classification'],
    },
    {
      id: 'route',
      kind: 'classify',
      label: 'Başvuru kurumlarını öner',
      invoke: 'tool',
      tool: 'suggest-authorities',
      input: { classification: '{{steps.classify}}' },
      tags: ['ui:progress', 'audience:user', 'phase:classification'],
    },
    {
      id: 'evidence',
      kind: 'evidence_check',
      label: 'Delil kontrol listesini oluştur',
      invoke: 'llm',
      system:
        'Sen HukukOS delil kontrol asistanısın. Olay özetine göre başvurucunun toplaması ' +
        'gereken delilleri kategorize et ve önceliklendir. Listeyi yalnızca metne dayandır; ' +
        'uydurma delil önerme.',
      prompt:
        'Aşağıdaki olay özeti ve sınıflandırmaya göre delil kontrol listesi üret:\n\n' +
        'Intake: {{steps.intake}}\nSınıflandırma: {{steps.classify}}\n\n' +
        'Yalnızca JSON üret.',
      schema: E2EEvidenceSchema,
      schemaName: 'E2EEvidence',
      temperature: 0.1,
      maxTokens: 800,
      tags: ['ui:progress', 'audience:user', 'phase:evidence'],
    },
    {
      id: 'statutes',
      kind: 'retrieve',
      label: 'Mevzuat adaylarını getir',
      invoke: 'tool',
      tool: 'rag-retrieve',
      input: {
        query: '{{input.rawInput}} {{steps.intake.summary}}',
        kinds: ['statute'],
        limit: '{{config.maxPassages}}',
      },
      tags: ['ui:progress', 'audience:lawyer', 'phase:retrieval'],
    },
    {
      id: 'precedents',
      kind: 'retrieve',
      label: 'İçtihat adaylarını getir',
      invoke: 'tool',
      tool: 'rag-retrieve',
      input: {
        query: '{{input.rawInput}} {{steps.intake.summary}}',
        kinds: ['precedent'],
        limit: '{{config.maxPassages}}',
      },
      tags: ['ui:progress', 'audience:lawyer', 'phase:retrieval'],
    },
    {
      id: 'skeleton',
      kind: 'draft',
      label: 'Şablonu seç',
      invoke: 'tool',
      tool: 'pick-template',
      input: { domain: '{{steps.classify.primaryDomain}}' },
      tags: ['ui:progress', 'audience:lawyer', 'phase:draft'],
    },
    {
      id: 'ground',
      kind: 'draft',
      label: 'Dilekçe taslağını üret',
      invoke: 'llm',
      system:
        'Sen HukukOS dilekçe taslağı yazarısın. Eldeki olay bilgisi ve getirilen kaynaklara ' +
        'dayanarak seçilen şablona uygun bir dilekçe taslağı üret. Her iddiayı yalnızca ' +
        'getirilen kaynaklara dayandır; uydurma atıf yapma. Dayanağı olmayan iddiaları ' +
        '"unsupportedClaims" listesine ekle. Taslak hiçbir zaman kesin hukuki tavsiye değildir.',
      prompt:
        'Aşağıdaki yapılandırılmış bilgi ve kaynaklara dayanarak dilekçe taslağı üret:\n\n' +
        'Intake: {{steps.intake}}\nSınıflandırma: {{steps.classify}}\n' +
        'Mevzuat: {{steps.statutes}}\nŞablon: {{steps.skeleton}}\n\n' +
        'Yalnızca JSON üret.',
      schema: E2EDraftSchema,
      schemaName: 'E2EDraft',
      temperature: 0.2,
      maxTokens: 1800,
      retries: 2,
      tags: ['ui:progress', 'audience:lawyer', 'isDraft:true', 'phase:draft'],
    },
    {
      id: 'validate',
      kind: 'validate',
      label: 'Taslağı doğrula',
      invoke: 'llm',
      system:
        'Sen HukukOS doğrulama asistanısın. Bir dilekçe taslağını dört açıdan incele: ' +
        '(1) dayanağı olmayan iddialar, (2) eksik olay bilgisi, (3) çelişen içtihat/mevzuat, ' +
        '(4) riskli ifadeler. Sadece taslakta ve getirilen kaynaklarda gördüğün şeyleri raporla. ' +
        'isSafeToShip alanını, kritik/hata düzeyinde sorun yoksa true yap.',
      prompt:
        'Aşağıdaki dilekçe taslağını doğrula:\n\n' +
        'Taslak: {{steps.ground}}\nMevzuat: {{steps.statutes}}\nIntake: {{steps.intake}}\n\n' +
        'Yalnızca JSON üret.',
      schema: E2EValidationSchema,
      schemaName: 'E2EValidation',
      temperature: 0.1,
      maxTokens: 1200,
      tags: ['ui:progress', 'audience:lawyer', 'phase:validate'],
    },
    {
      id: 'finalize',
      kind: 'intake',
      label: 'E2E çıktısını mühürle',
      invoke: 'finalize',
      from: 'intake',
    },
  ],
};
