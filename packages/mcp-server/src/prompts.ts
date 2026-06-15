/**
 * MCP prompts.
 *
 *   citizen_intake_prompt            — initial citizen interview
 *   lawyer_review_prompt             — lawyer review checklist
 *   precedent_research_prompt        — guided precedent search
 *   petition_drafting_prompt         — structured petition drafting
 *   legal_source_validation_prompt   — verify a source's authority & reachability
 *
 * Prompts are static templates. They DO NOT call the API. They
 * tell the host agent (Claude Desktop, etc.) what role to assume,
 * what to ask the user, and what tools to call.
 */
import {
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  type GetPromptResult,
  type ListPromptsResult,
} from '@modelcontextprotocol/sdk/types.js';
import type { Server } from '@modelcontextprotocol/sdk/server/index.js';

interface PromptArg {
  name: string;
  description: string;
  required: boolean;
}

interface PromptDef {
  name: string;
  description: string;
  arguments: PromptArg[];
  build(args: Record<string, string>): GetPromptResult;
}

const REQUIRED = (name: string, description: string): PromptArg => ({ name, description, required: true });
const OPTIONAL = (name: string, description: string): PromptArg => ({ name, description, required: false });

function msg(role: 'user' | 'assistant', text: string): GetPromptResult['messages'][number] {
  return { role, content: { type: 'text', text } };
}

const PROMPTS: PromptDef[] = [
  {
    name: 'citizen_intake_prompt',
    description:
      'Run a structured intake interview with a citizen to capture a legal matter. ' +
      'Use hukukos_create_matter, then hukukos_intake_matter, then hukukos_extract_facts, ' +
      'then hukukos_generate_missing_questions.',
    arguments: [
      OPTIONAL('language', 'User language: "tr" or "en". Defaults to tr.'),
      OPTIONAL('initialStory', 'If the user has already written a story, paste it here.'),
    ],
    build(args) {
      const lang = (args.language ?? 'tr').toLowerCase() === 'en' ? 'English' : 'Türkçe';
      const story = args.initialStory?.trim();
      return {
        description: 'Citizen intake — interview the user and create a matter.',
        messages: [
          msg(
            'user',
            [
              `Sen deneyimli bir hukuk asistanısın. Aşağıdaki adımları sırayla uygula ve cevapları ${lang} ver.`,
              '',
              '1) Kullanıcıyı selamla ve yaşadığı hukuki olayı özetlemesini iste. Eğer kısa ve net yazamıyorsa, "önce en önemli olan nedir?" diye sor.',
              '2) Olayı duyduğunda `hukukos_create_matter` çağır ve title alanını kullanıcının özetinden üret.',
              '3) `hukukos_intake_matter` ile story alanını kaydet.',
              '4) `hukukos_extract_facts` çağır ve çıkan yapılandırılmış gerçekleri kullanıcıya onaylat.',
              '5) `hukukos_generate_missing_questions` ile eksik soruları sor. Her soruyu kullanıcıya tek tek sor, sonraki soruya geçmeden önce cevabı bekle.',
              '6) Tüm cevaplar toplandığında `hukukos_classify_issue` çalıştır ve kullanıcıya "dosyanız hangi hukuk alanına giriyor" özetini ver.',
              '',
              story
                ? `Kullanıcının önceden yazdığı özet: ${story}`
                : 'Kullanıcının henüz yazdığı bir metin yok. Selamlama cümlesiyle başla.',
            ].join('\n'),
          ),
        ],
      };
    },
  },
  {
    name: 'lawyer_review_prompt',
    description:
      'Review a draft document and decide whether to approve, request changes, or escalate. ' +
      'Use hukukos_get_matter, hukukos_validate_draft, and hukukos_lawyer_review_notes.',
    arguments: [
      REQUIRED('matterId', 'Matter id to review.'),
      OPTIONAL('documentId', 'Optional specific document id; if omitted, the latest is used.'),
      OPTIONAL('focus', 'Optional: a specific concern to focus on (e.g. "delil zinciri", "ispat").'),
    ],
    build(args) {
      const docArg = args.documentId ? args.documentId : 'latest';
      const focus = args.focus ? `Özellikle şu konuya odaklan: ${args.focus}.` : '';
      return {
        description: 'Lawyer review — validate the draft and record a decision.',
        messages: [
          msg(
            'user',
            [
              'Sen kıdemli bir avukatsın. Aşağıdaki adımları uygula:',
              '',
              `1) Matter ${args.matterId} için \`hukukos_get_matter\` çağır ve son durumu oku.`,
              `2) ${docArg === 'latest' ? 'Matter\'ın son taslak dokümanını bul' : `Doküman ${args.documentId} bilgisini getir`} ve \`hukukos_validate_draft\` ile doğrula.`,
              '3) Doğrulama sonucunda gelen `errors` ve `warnings` listesini dikkatlice incele. Tutanaklı kaynaklar için `hukukos_search_legislation` çağır.',
              '4) Kararını ver: `approve` | `request_changes` | `escalate` | `note`.',
              `5) Kararını ve notlarını \`hukukos_lawyer_review_notes\` ile kaydet. ${focus}`,
              '',
              'Önemli: yalnızca hukuki gerçeklere dayan. Yetersiz bilgi varsa "request_changes" de ve eksik olanları madde madde yaz.',
            ].join('\n'),
          ),
        ],
      };
    },
  },
  {
    name: 'precedent_research_prompt',
    description:
      'Conduct structured precedent research for a matter. Use hukukos_search_precedents and ' +
      'hukukos_retrieve_for_matter. Group findings by court level and date.',
    arguments: [
      REQUIRED('matterId', 'Matter id.'),
      REQUIRED('issue', 'The legal issue to research, phrased as a search query.'),
      OPTIONAL('courtLevel', 'Optional: first_instance | appellate | supreme | constitutional.'),
      OPTIONAL('dateFrom', 'Optional: ISO date; only consider decisions after this date.'),
    ],
    build(args) {
      const filters: string[] = [];
      if (args.courtLevel) filters.push(`Mahkeme seviyesi: ${args.courtLevel}.`);
      if (args.dateFrom) filters.push(`Yalnızca ${args.dateFrom} sonrası kararlar.`);
      return {
        description: 'Precedent research — search and rank court decisions.',
        messages: [
          msg(
            'user',
            [
              `Aşağıdaki konu için emsal araştırması yap: ${args.issue}.`,
              '',
              'Adımlar:',
              `1) \`hukukos_search_precedents\` ile ilk taramayı yap. matterId = ${args.matterId}. ${filters.join(' ')}`,
              '2) En yüksek skorlu 3 sonucu `hukukos_retrieve_for_matter` ile detaylandır.',
              '3) Bulguları mahkeme seviyesine ve tarihe göre grupla.',
              '4) Her bulgunun yanına: karar tarihi, mahkeme, esas numarası, ilgili kanun maddesi, 1-2 cümlelik özet ekle.',
              '5) Sonunda: "Bu konuda kesin bir içtihat birliği yok" veya "...yönünde yerleşik içtihat vardır" gibi net bir tez cümlesi kur.',
              '',
              'UYARI: içtihat yoksa uydurma. Bulamazsan "güncel içtihata erişilemedi" de ve nedenlerini yaz.',
            ].join('\n'),
          ),
        ],
      };
    },
  },
  {
    name: 'petition_drafting_prompt',
    description:
      'Draft a legal petition for a matter. Use hukukos_generate_petition_draft, then ' +
      'hukukos_validate_draft, then iterate.',
    arguments: [
      REQUIRED('matterId', 'Matter id.'),
      REQUIRED('documentType', 'Document type id (e.g. "dilekce", "ihtarname", "sozlesme").'),
      REQUIRED('title', 'Document title.'),
      OPTIONAL('templateId', 'Optional: existing template id to use as scaffold.'),
    ],
    build(args) {
      return {
        description: 'Petition drafting — create, validate, iterate.',
        messages: [
          msg(
            'user',
            [
              `Aşağıdaki görev için yapılandırılmış bir dilekçe taslağı üret:`,
              '',
              `- Matter: ${args.matterId}`,
              `- Tür: ${args.documentType}`,
              `- Başlık: ${args.title}`,
              args.templateId ? `- Şablon: ${args.templateId}` : '',
              '',
              'Adımlar:',
              "1) Matter'ın mevcut DSL'ini oku. Eksik alanları önce `hukukos_generate_missing_questions` ile sor.",
              '2) Taslak için gerekli olan mevzuat ve içtihat paragraflarını `hukukos_retrieve_for_matter` ile getir.',
              '3) `hukukos_generate_petition_draft` çağır. bodyJson alanını madde madde doldur: taraflar, olaylar, talepler, dayanaklar.',
              '4) `hukukos_validate_draft` ile taslağı doğrula. `errors` varsa düzelt, yoksa `hukukos_export_document` ile DOCX üret.',
              '',
              'ÖNEMLİ: taslak hukuki müsvedde niteliğindedir. Çıktının sonuna "Bu belge hukuki görüş değildir" notunu ekle.',
            ]
              .filter(Boolean)
              .join('\n'),
          ),
        ],
      };
    },
  },
  {
    name: 'legal_source_validation_prompt',
    description:
      'Validate a legal source: confirm authority, reachability, and the scope of its ' +
      'applicability. Use hukukos_explain_sources and hukukos_retrieve_for_matter.',
    arguments: [
      REQUIRED('sourceId', 'Source id (UUID or code).'),
      OPTIONAL('topic', 'Optional: the specific topic / article being verified.'),
    ],
    build(args) {
      return {
        description: 'Legal source validation — verify authority and reachability.',
        messages: [
          msg(
            'user',
            [
              `Aşağıdaki hukuki kaynağı doğrula: ${args.sourceId}.`,
              args.topic ? `Konu: ${args.topic}` : '',
              '',
              'Adımlar:',
              "1) `hukukos_explain_sources` ile kaynağın metadata'sını getir. Yayıncı kurum, kapsam, aktiflik durumunu not et.",
              '2) Eğer aktiflik=false ise uyarı ver ve kullanıcıya sor: "Bu kaynağa yine de güvenmek istiyor musunuz?"',
              '3) `hukukos_retrieve_for_matter` ile bu kaynaktan bir örnek pasaj çek ve pasajın URL/locator bilgisi gerçekten döndüğünü doğrula.',
              '4) Pasajda "yürürlükten kaldırıldı", "mülga" gibi ifadeler varsa kullanıcıyı uyar.',
              '5) Sonunda: "Bu kaynak X tarihinde geçerli olup Y kapsamındadır" gibi net bir tez cümlesi kur.',
            ]
              .filter(Boolean)
              .join('\n'),
          ),
        ],
      };
    },
  },
];

export function registerPrompts(server: Server): void {
  server.setRequestHandler(ListPromptsRequestSchema, async (): Promise<ListPromptsResult> => {
    return {
      prompts: PROMPTS.map((p) => ({
        name: p.name,
        description: p.description,
        arguments: p.arguments,
      })),
    };
  });

  server.setRequestHandler(GetPromptRequestSchema, async (req): Promise<GetPromptResult> => {
    return buildPrompt(req.params.name, req.params.arguments ?? {});
  });
}

/** Render a prompt by name. Exposed for tests / programmatic use. */
export function buildPrompt(
  name: string,
  args: Record<string, unknown>,
): GetPromptResult {
  const def = PROMPTS.find((p) => p.name === name);
  if (!def) {
    throw new Error(`Unknown prompt: ${name}`);
  }
  const stringArgs: Record<string, string> = {};
  for (const [k, v] of Object.entries(args)) {
    stringArgs[k] = String(v ?? '');
  }
  for (const a of def.arguments) {
    if (a.required && !(stringArgs[a.name]?.trim())) {
      throw new Error(`Missing required argument: ${a.name}`);
    }
  }
  return def.build(stringArgs);
}

/** List prompt definitions (without the `build` fn). Exposed for tests. */
export function listPromptDefs(): Array<{
  name: string;
  description: string;
  arguments: PromptArg[];
}> {
  return PROMPTS.map((p) => ({
    name: p.name,
    description: p.description,
    arguments: p.arguments,
  }));
}
