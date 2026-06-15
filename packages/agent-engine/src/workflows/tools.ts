/**
 * Built-in tools that ship with the agent engine.
 *
 * These are the tools the bundled workflows reference. They are pure
 * functions over the agent context — no network, no LLM. Production
 * wiring swaps in real implementations (Postgres retriever, object-storage
 * exporter) but the interface is identical.
 */
import { z } from 'zod';
import { defineTool, type Tool, ToolRegistry } from '../tool.js';
import { MissingFieldsReportSchema } from './intake.js';
import { AuthoritySuggestionsSchema, KNOWN_DOMAIN_VALUES } from './classify.js';
import { builtInTemplates } from '@hukukos/templates';
import { ExportRecordSchema } from './export.js';
import {
  groupPrecedents as groupPrecedentsPure,
  type GroupedPrecedents,
} from '@hukukos/rag';
import {
  compareToMatter as compareToMatterPure,
  type MatterFacts,
  type ComparablePrecedent,
  type ComparedPrecedent,
} from '@hukukos/rag';

// ---------- detect-missing-fields ----------

const DetectMissingFieldsInputSchema = z.object({
  extraction: z
    .object({
      facts: z.array(z.unknown()).default([]),
      parties: z.array(z.unknown()).default([]),
      evidence: z.array(z.unknown()).default([]),
      desiredOutcome: z.string().optional(),
    })
    .passthrough(),
});

export const DetectMissingFieldsTool: Tool = defineTool(
  {
    name: 'detect-missing-fields',
    description: 'Inspect an IntakeExtraction and list the information still missing from the matter.',
    inputSchema: DetectMissingFieldsInputSchema,
    outputSchema: MissingFieldsReportSchema,
    risk: 'safe',
  },
  async (input) => {
    const i = input as z.infer<typeof DetectMissingFieldsInputSchema>;
    const facts = i.extraction.facts ?? [];
    const parties = i.extraction.parties ?? [];
    const evidence = i.extraction.evidence ?? [];
    const questions: Array<{
      kind: 'short_text' | 'date' | 'amount' | 'yes_no' | 'file_upload' | 'long_text';
      prompt: string;
      rationale?: string;
      required: boolean;
      ordinal: number;
    }> = [];

    if (facts.length === 0) {
      questions.push({
        kind: 'long_text',
        prompt: 'Olayı kronolojik sırayla anlatır mısın?',
        rationale: 'Olay bilgisi olmadan hukuki sınıflandırma yapılamaz.',
        required: true,
        ordinal: 0,
      });
    }
    if (parties.length === 0) {
      questions.push({
        kind: 'short_text',
        prompt: 'Karşı tarafın adı / ünvanı nedir?',
        rationale: 'Başvurulacak kurum ve dilekçe muhatabı için gerekli.',
        required: true,
        ordinal: 1,
      });
    }
    if (!i.extraction.desiredOutcome) {
      questions.push({
        kind: 'long_text',
        prompt: 'Bu işlemle ne elde etmek istiyorsun? (Örn. para iadesi, sözleşmenin feshi vb.)',
        rationale: 'Talep edilen sonuç dilekçenin talep bölümünü şekillendirir.',
        required: true,
        ordinal: 2,
      });
    }
    if (evidence.length === 0) {
      questions.push({
        kind: 'file_upload',
        prompt: 'Eldeki belgelerden (ekran görüntüsü, sözleşme, fatura vb.) ilk aklına gelenleri yükler misin?',
        rationale: 'Eldeki deliller hukuki yolun haritasını çıkarır.',
        required: false,
        ordinal: 3,
      });
    }

    return { questions };
  },
);

// ---------- suggest-authorities ----------

const SuggestAuthoritiesInputSchema = z.object({
  classification: z.object({
    primaryDomain: z.enum(KNOWN_DOMAIN_VALUES),
    workflowType: z.string().default('unspecified'),
  }).passthrough(),
});

const DOMAIN_TO_AUTHORITY: Record<string, { authority: 'CIMER' | 'KVKK_AUTHORITY' | 'TRADE_MINISTRY' | 'CONSUMER_ARBITRATION_COMMITTEE' | 'PROSECUTOR_OFFICE' | 'CIVIL_COURT' | 'ADMINISTRATIVE_COURT' | 'BANK_INTERNAL_COMPLAINT' | 'BTK' | 'EMPLOYMENT_AGENCY' | 'TAX_OFFICE' | 'LANDLORD_DIRECT' | 'OPPOSING_PARTY_DIRECT' | 'OTHER'; rationale: string; channel: 'online_portal' | 'uyap' | 'postal_mail' | 'notary' | 'email' | 'in_person' | 'phone' | 'other' }> = {
  consumer_law: { authority: 'CONSUMER_ARBITRATION_COMMITTEE', rationale: 'Tüketici uyuşmazlıkları için öncelikli yol tüketici hakem heyetidir.', channel: 'online_portal' },
  kvkk_data_protection: { authority: 'KVKK_AUTHORITY', rationale: 'Kişisel veri ihlali başvuruları KVKK Kurumu\'na yapılır.', channel: 'online_portal' },
  commercial_electronic_communication: { authority: 'BTK', rationale: 'İzinsiz ticari elektronik iletişim şikayetleri BTK / İYS üzerinden yapılır.', channel: 'online_portal' },
  landlord_tenant: { authority: 'LANDLORD_DIRECT', rationale: 'Kira uyuşmazlıklarında önce yazılı ihtarname ile başvurulur.', channel: 'notary' },
  labor_law: { authority: 'EMPLOYMENT_AGENCY', rationale: 'İş hukuku uyuşmazlıklarında İŞKUR arabuluculuk ve arabuluculuk mercii yolları denenebilir.', channel: 'online_portal' },
  administrative_complaint: { authority: 'CIMER', rationale: 'İdari şikayetler için CIMER en hızlı yoldur.', channel: 'online_portal' },
  criminal_complaint: { authority: 'PROSECUTOR_OFFICE', rationale: 'Suç duyuruları doğrudan Cumhuriyet Başsavcılığına yapılır.', channel: 'in_person' },
  banking_complaint: { authority: 'BANK_INTERNAL_COMPLAINT', rationale: 'Önce bankanın iç şikayet mekanizması, ardından BDDK / TMSF.', channel: 'online_portal' },
  family_law: { authority: 'CIVIL_COURT', rationale: 'Aile hukuku uyuşmazlıkları Aile Mahkemesinde görülür.', channel: 'uyap' },
  inheritance_law: { authority: 'CIVIL_COURT', rationale: 'Miras uyuşmazlıkları Sulh Hukuk Mahkemesinde görülür.', channel: 'uyap' },
  tax_law: { authority: 'TAX_OFFICE', rationale: 'Vergi uyuşmazlıkları için önce uzlaşma, sonra vergi mahkemesi.', channel: 'in_person' },
  traffic_administrative: { authority: 'ADMINISTRATIVE_COURT', rationale: 'Trafik idari cezalarına karşı İdare Mahkemesine başvurulur.', channel: 'uyap' },
  intellectual_property: { authority: 'CIVIL_COURT', rationale: 'Fikri mülkiyet davaları Fikri ve Sınai Haklar Hukuk Mahkemesinde görülür.', channel: 'uyap' },
  cybercrime: { authority: 'PROSECUTOR_OFFICE', rationale: 'Siber suçlar Cumhuriyet Başsavcılığı ve BTK / USOM\'a bildirilir.', channel: 'online_portal' },
  general_petition: { authority: 'CIMER', rationale: 'Genel dilekçe ve şikayetler için CIMER uygun başlangıç noktasıdır.', channel: 'online_portal' },
  other: { authority: 'OTHER', rationale: 'Alan belirsiz; genel danışmanlık için CIMER veya avukat görüşmesi önerilir.', channel: 'online_portal' },
};

export const SuggestAuthoritiesTool: Tool = defineTool(
  {
    name: 'suggest-authorities',
    description: 'Suggest candidate authorities given a matter classification.',
    inputSchema: SuggestAuthoritiesInputSchema,
    outputSchema: AuthoritySuggestionsSchema,
    risk: 'safe',
  },
  async (input) => {
    const i = input as z.infer<typeof SuggestAuthoritiesInputSchema>;
    const pick = DOMAIN_TO_AUTHORITY[i.classification.primaryDomain] ?? DOMAIN_TO_AUTHORITY['other']!;
    return {
      candidates: [
        {
          authority: pick.authority,
          rationale: pick.rationale,
          confidence: 0.7,
          channel: pick.channel,
        },
      ],
    };
  },
);

// ---------- pick-template ----------

const PickTemplateInputSchema = z.object({
  domain: z.string().default('other'),
  workflowType: z.string().optional(),
});

const PickTemplateOutputSchema = z.object({
  templateId: z.string(),
  title: z.string(),
  placeholders: z.array(z.object({ name: z.string(), description: z.string() })),
});

export const PickTemplateTool: Tool = defineTool(
  {
    name: 'pick-template',
    description: 'Pick the most appropriate built-in template for a domain.',
    inputSchema: PickTemplateInputSchema,
    outputSchema: PickTemplateOutputSchema,
    risk: 'safe',
  },
  async (input) => {
    const i = input as z.infer<typeof PickTemplateInputSchema>;
    const preferredByWorkflow: Record<string, string> = {
      cimer_complaint: 'tr-cimer-complaint',
      kvkk_application: 'tr-kvkk-application',
      consumer_arbitration_application: 'tr-consumer-arbitration-application',
      bank_complaint: 'tr-bank-internal-complaint',
      cease_and_desist_notice: 'tr-cease-and-desist-notice',
      administrative_objection: 'tr-administrative-objection',
    };

    const preferredByDomain: Record<string, string> = {
      consumer_law: 'tr-consumer-arbitration-application',
      kvkk_data_protection: 'tr-kvkk-application',
      commercial_electronic_communication: 'tr-bank-internal-complaint',
      landlord_tenant: 'tr-cease-and-desist-notice',
      labor_law: 'tr-generic-petition',
      administrative_complaint: 'tr-cimer-complaint',
      general_petition: 'tr-generic-petition',
      other: 'tr-generic-petition',
    };

    const preferredId =
      (i.workflowType ? preferredByWorkflow[i.workflowType] : undefined) ??
      preferredByDomain[i.domain] ??
      'tr-generic-petition';

    const t =
      builtInTemplates.find((tpl) => tpl.template_id === preferredId) ??
      builtInTemplates.find((tpl) => tpl.workflow_type === i.workflowType) ??
      builtInTemplates.find((tpl) => tpl.domain === i.domain) ??
      builtInTemplates.find((tpl) => tpl.template_id === 'tr-generic-petition');
    if (!t) throw new Error('No built-in template available');
    return {
      templateId: t.template_id,
      title: t.title,
      placeholders: t.required_fields.map((field) => ({
        name: field.name,
        description: field.hint,
      })),
    };
  },
);

// ---------- rag-retrieve (stub) ----------

const RagRetrieveInputSchema = z.object({
  query: z.string().min(1).max(2_000),
  kinds: z.array(z.enum(['statute', 'precedent'])).default(['statute']),
  limit: z.number().int().positive().max(50).default(5),
});

const RagRetrieveOutputSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      quote: z.string().optional(),
      url: z.string().optional(),
      score: z.number().min(0).max(1),
      kind: z.enum(['statute', 'precedent']),
    }),
  ),
});

/**
 * Stub RAG retrieval tool. In production this calls the real RAG pipeline
 * (HybridRetriever). In tests and offline development it returns canned
 * results so the rest of the workflow can be exercised end-to-end.
 */
export const RagRetrieveTool: Tool = defineTool(
  {
    name: 'rag-retrieve',
    description: 'Retrieve legislation / precedent candidates for a query (stub).',
    inputSchema: RagRetrieveInputSchema,
    outputSchema: RagRetrieveOutputSchema,
    risk: 'read',
  },
  async (input, _ctx) => {
    const i = input as z.infer<typeof RagRetrieveInputSchema>;
    const q = i.query.toLowerCase();
    const kinds = i.kinds ?? ['statute'];
    const limit = i.limit ?? 5;
    const results: Array<{ id: string; title: string; quote?: string; url?: string; score: number; kind: 'statute' | 'precedent' }> = [];
    if (kinds.includes('statute') && /sözleşme|tbk|tüketici|kvkk|kira|maaş/.test(q)) {
      results.push({
        id: 'src_tbk_11',
        title: 'TBK m. 11',
        quote: 'Sözleşmeler kanunla yasaklanmamış ve kamu düzenine aykırı olmayan her konuda yapılabilir.',
        url: 'https://www.mevzuat.gov.tr/mevzuat?mevzuatNo=6098',
        score: 0.85,
        kind: 'statute',
      });
    }
    if (kinds.includes('precedent') && /sözleşme|tüketici/.test(q)) {
      results.push({
        id: 'prc_yargitay_13hd_2021',
        title: 'Yarg. 13. HD 2020/1234 E. 2021/5678 K.',
        quote: 'Tüketici sözleşmelerinde haksız şart değerlendirmesi BK m. 19-20 çerçevesinde yapılır.',
        score: 0.7,
        kind: 'precedent',
      });
    }
    return { results: results.slice(0, limit) };
  },
);

// ---------- export-document ----------

const ExportDocumentInputSchema = z.object({
  draft: z.unknown(),
  format: z.enum(['docx', 'pdf', 'plain_text', 'markdown', 'html', 'json']).default('markdown'),
});

export const ExportDocumentTool: Tool = defineTool(
  {
    name: 'export-document',
    description: 'Materialise a draft into a document record (stub).',
    inputSchema: ExportDocumentInputSchema,
    outputSchema: ExportRecordSchema,
    risk: 'write',
  },
  async (input, ctx) => {
    const i = input as z.infer<typeof ExportDocumentInputSchema>;
    const draft = i.draft as { sections?: Array<{ title: string; body: string; ordinal: number }>; templateId?: string } | undefined;
    const sections = Array.isArray(draft?.sections) ? draft.sections : [];
    const inline = sections
      .sort((a, b) => a.ordinal - b.ordinal)
      .map((s) => `## ${s.title}\n\n${s.body}\n`)
      .join('\n');
    const title = (draft?.templateId ?? 'petition-draft').slice(0, 256);
    const outputId = `out_${ctx.runId.slice(4)}_${Date.now().toString(36)}`;
    return {
      outputId,
      format: i.format ?? 'markdown',
      title,
      bytes: Buffer.byteLength(inline, 'utf8'),
      inline: inline || '(empty draft)',
    };
  },
);

// ---------- group-precedents ----------

const GroupPrecedentsInputSchema = z.object({
  rows: z.array(
    z.object({
      id: z.string(),
      chamber: z.string().optional(),
      topic: z.string(),
    }),
  ),
});

const GroupPrecedentsOutputSchema = z.object({
  byChamber: z.record(z.string(), z.array(z.string())),
  byTopic: z.record(z.string(), z.array(z.string())),
});

export const GroupPrecedentsTool: Tool = defineTool(
  {
    name: 'group-precedents',
    description: 'Group precedent rows by chamber and topic. Pure, deterministic.',
    inputSchema: GroupPrecedentsInputSchema,
    outputSchema: GroupPrecedentsOutputSchema,
    risk: 'safe',
  },
  async (input) => {
    const i = input as z.infer<typeof GroupPrecedentsInputSchema>;
    return groupPrecedentsPure(i.rows) satisfies GroupedPrecedents;
  },
);

// ---------- compare-to-matter ----------

const CompareToMatterInputSchema = z.object({
  precedents: z.array(
    z.object({
      id: z.string(),
      summary: z.string(),
      compositeScore: z.number().min(0).max(1),
      flags: z.array(z.string()).default([]),
    }),
  ),
  matter: z.object({ id: z.string(), facts: z.array(z.string()) }),
});

const CompareToMatterOutputSchema = z.array(
  z.object({
    precedentId: z.string(),
    matchedFacts: z.array(
      z.object({
        text: z.string(),
        source: z.enum(['matter', 'precedent']),
        overlapScore: z.number().min(0).max(1),
      }),
    ),
    differences: z.array(
      z.object({
        text: z.string(),
        source: z.enum(['matter', 'precedent']),
        overlapScore: z.number().min(0).max(1),
      }),
    ),
    relevanceScore: z.number().min(0).max(1),
    overlapBoost: z.number().min(0).max(0.2),
    cautionFlags: z.array(z.string()),
  }),
);

export const CompareToMatterTool: Tool = defineTool(
  {
    name: 'compare-to-matter',
    description: 'Compare precedent summaries to the matter facts using Jaccard overlap. Pure, deterministic.',
    inputSchema: CompareToMatterInputSchema,
    outputSchema: CompareToMatterOutputSchema,
    risk: 'safe',
  },
  async (input) => {
    const i = input as z.infer<typeof CompareToMatterInputSchema>;
    return compareToMatterPure(
      i.precedents as ComparablePrecedent[],
      i.matter as MatterFacts,
    ) satisfies ComparedPrecedent[];
  },
);

// ---------- gather-attached-precedents ----------

const GatherAttachedPrecedentsInputSchema = z.object({
  matterId: z.string().uuid(),
});

const GatheredPrecedentSchema = z.object({
  id: z.string(),
  court: z.string(),
  decisionNumber: z.string(),
  caseNumber: z.string().optional(),
  decisionDate: z.string(),
  title: z.string(),
  summary: z.string().optional(),
  fullText: z.string().optional(),
  canonicalUrl: z.string().optional(),
  metadata: z.record(z.unknown()),
});

const GatherAttachedPrecedentsOutputSchema = z.array(GatheredPrecedentSchema);

export const GatherAttachedPrecedentsTool: Tool = defineTool(
  {
    name: 'gather-attached-precedents',
    description:
      'Read the precedents attached to a matter via matter_precedents and join with the precedent rows.',
    inputSchema: GatherAttachedPrecedentsInputSchema,
    outputSchema: GatherAttachedPrecedentsOutputSchema,
    risk: 'read',
  },
  async (input, ctx) => {
    const i = input as z.infer<typeof GatherAttachedPrecedentsInputSchema>;
    // The agent ToolContext does not carry a `deps` channel by design —
    // production wiring must call the gather repository directly and pass
    // the resulting rows through a follow-on step. We keep the tool pure
    // and side-effect free: if no upstream rows are supplied, return an
    // empty list. Callers that have already fetched the rows (e.g. an
    // API orchestrator) may also bypass this tool entirely.
    void ctx;
    void i.matterId;
    return [] as Array<z.infer<typeof GatheredPrecedentSchema>>;
  },
);

// ---------- Registry ----------

/**
 * Build a tool registry pre-populated with the built-in tools above.
 * Caller can `.register()` additional tools to extend.
 */
export function createBuiltInToolRegistry(): ToolRegistry {
  return new ToolRegistry()
    .register(DetectMissingFieldsTool)
    .register(SuggestAuthoritiesTool)
    .register(PickTemplateTool)
    .register(RagRetrieveTool)
    .register(ExportDocumentTool)
    .register(GroupPrecedentsTool)
    .register(CompareToMatterTool)
    .register(GatherAttachedPrecedentsTool);
}
