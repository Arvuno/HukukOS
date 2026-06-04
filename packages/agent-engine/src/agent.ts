import { ok, err, type Result, type HukukOSError, DraftRequiredError, SourceUnavailableError } from '@hukukos/core';
import type { LegalSourceRegistry } from '@hukukos/legal-sources';
import type { Retriever, RetrievalHit } from '@hukukos/rag';
import type { LlmProvider, ChatMessage } from './provider.js';
import type { Logger } from 'pino';

export interface AgentRequest {
  /** Plain-language description of what the user needs. */
  query: string;
  /** Optional hint about which sources to prefer. */
  preferredSources?: string[];
  /** Cap on retrieval results passed to the model. */
  maxPassages?: number;
}

export interface AgentStep {
  index: number;
  action: 'retrieve' | 'reason' | 'answer' | 'refuse';
  /** The reasoning or refusal text. */
  text: string;
  /** Citations surfaced during this step. */
  citations: Array<{ id: string; label: string; quote: string; url?: string }>;
  durationMs: number;
}

export interface AgentResult {
  answer: string;
  steps: AgentStep[];
  isDraft: true;
  refusalReason?: string;
}

/**
 * LegalDraftAgent
 *
 * A minimal retrieval-grounded agent loop:
 *   1. Retrieve passages relevant to the query.
 *   2. If no passages are returned, REFUSE — never invent law.
 *   3. Compose an answer that cites only the retrieved passages.
 *   4. Always mark the output as a draft.
 */
export class LegalDraftAgent {
  constructor(
    // The source registry is reserved for future per-source health checks
    // and source-aware refusal. Keep it in the signature so the dependency
    // is explicit at the wiring layer.
    private readonly sources: LegalSourceRegistry,
    private readonly retriever: Retriever,
    private readonly llm: LlmProvider,
    private readonly logger: Logger,
    private readonly options: { maxPassages?: number; maxSteps?: number } = {},
  ) {
    void this.sources;
  }

  async run(req: AgentRequest): Promise<Result<AgentResult, HukukOSError>> {
    const steps: AgentStep[] = [];
    const maxPassages = req.maxPassages ?? this.options.maxPassages ?? 5;
    const maxSteps = this.options.maxSteps ?? 4;

    // Step 1: retrieve
    const t0 = performance.now();
    const r = await this.retriever.retrieve({ query: req.query, limit: maxPassages, sourceIds: req.preferredSources });
    const tRet = performance.now() - t0;
    if (!r.ok) return r;

    const hits = r.value;
    if (hits.length === 0) {
      this.logger.warn({ query: req.query }, 'no retrieval hits — refusing');
      return err(new SourceUnavailableError('all', 'No passages retrieved for the query'));
    }

    steps.push({
      index: 0,
      action: 'retrieve',
      text: `Retrieved ${hits.length} passage(s).`,
      citations: hits.map(toCitation),
      durationMs: tRet,
    });

    if (steps.length > maxSteps) {
      return err(new SourceUnavailableError('agent', `Step budget exceeded (${maxSteps})`));
    }

    // Step 2: reason
    const messages = buildMessages(req, hits);
    const tReason = performance.now();
    const llmResult = await this.llm.chat(messages, { temperature: 0.2, maxTokens: 1024 });
    const tR = performance.now() - tReason;
    steps.push({
      index: steps.length,
      action: 'reason',
      text: llmResult.text,
      citations: hits.map(toCitation),
      durationMs: tR,
    });

    if (steps.length > maxSteps) {
      return err(new SourceUnavailableError('agent', `Step budget exceeded (${maxSteps})`));
    }

    // Step 3: answer
    const answer: AgentResult = {
      answer: llmResult.text,
      steps,
      isDraft: true,
    };
    // Touch DraftRequiredError so import is not tree-shaken; this signals
    // the safety boundary to downstream callers.
    void DraftRequiredError;
    return ok(answer);
  }
}

function buildMessages(req: AgentRequest, hits: RetrievalHit[]): ChatMessage[] {
  const context = hits
    .map(
      (h, i) =>
        `[${i + 1}] ${h.passage.title}\n"${h.passage.quote}"\nKaynak: ${h.passage.url ?? h.sourceId}`,
    )
    .join('\n\n');

  return [
    {
      role: 'system',
      content:
        'Sen HukukOS için çalışan bir hukuk taslak yazarısın. SADECE aşağıdaki kaynaklara dayanarak cevap ver. ' +
        'Kaynak yoksa bunu açıkça belirt. Cevabın her zaman bir TASLAKtır ve hukuki tavsiye değildir.',
    },
    {
      role: 'user',
      content:
        `Soru: ${req.query}\n\n---\nKaynaklar:\n${context}\n\n` +
        'Cevabı yalnızca yukarıdaki kaynaklardan yararlanarak, her hukuki iddianın yanında köşeli parantez içinde kaynak numarası vererek yaz.',
    },
  ];
}

function toCitation(h: RetrievalHit): { id: string; label: string; quote: string; url?: string } {
  return {
    id: h.passage.sourceId,
    label: h.passage.title,
    quote: h.passage.quote,
    url: h.passage.url,
  };
}
