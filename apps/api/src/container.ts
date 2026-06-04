import type { Env } from './config.js';
import type { LlmProvider } from '@hukukos/agent-engine';
import { StubLlmProvider } from '@hukukos/agent-engine';
import { createLogger } from '@hukukos/observability';
import { SourceRegistry, FixtureAdapter } from '@hukukos/legal-sources';
import { HashEmbeddingProvider, InMemoryVectorStore, HybridRetriever } from '@hukukos/rag';
import { createTokenService, type TokenService } from '@hukukos/auth';

export interface AppContainer {
  env: Env;
  log: ReturnType<typeof createLogger>;
  sources: SourceRegistry;
  retriever: HybridRetriever;
  llm: LlmProvider;
  tokens: TokenService;
}

export function buildContainer(env: Env): AppContainer {
  const log = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL });

  const sources = new SourceRegistry();
  // Register a minimal fixture source so the API is usable out of the box.
  sources.register(
    new FixtureAdapter({
      id: 'fixture',
      displayName: 'Geliştirme Veri Seti',
      statutes: {
        'kanun:6098': {
          title: 'Türk Borçlar Kanunu (örnek)',
          passages: [
            {
              sourceId: 'TBK-m11',
              ref: { source: 'mevzuat', number: '6098', kind: 'kanun' },
              title: 'TBK m. 11 — Sözleşme serbestisi',
              quote:
                'Taraflar, kanunla yasaklanmamış ve kamu düzenine aykırı olmayan her konuda sözleşme yapabilirler.',
              retrievedAt: new Date().toISOString(),
            },
            {
              sourceId: 'TBK-m12',
              ref: { source: 'mevzuat', number: '6098', kind: 'kanun' },
              title: 'TBK m. 12 — Genel işlem koşulları',
              quote:
                'Genel işlem koşulları, sözleşme yapılırken dürüstlük kurallarına aykırı biçimde diğer tarafın aleyhine kullanılamaz.',
              retrievedAt: new Date().toISOString(),
            },
          ],
        },
      },
    }),
  );

  const embedder = new HashEmbeddingProvider(128);
  const store = new InMemoryVectorStore();
  const retriever = new HybridRetriever(sources, embedder, store);

  const llm: LlmProvider = (() => {
    switch (env.LLM_PROVIDER) {
      case 'anthropic':
        // TODO(api): wire up @anthropic-ai/sdk when an API key is provided.
        log.warn('LLM_PROVIDER=anthropic is not yet wired — falling back to stub.');
        return new StubLlmProvider();
      case 'openai':
        log.warn('LLM_PROVIDER=openai is not yet wired — falling back to stub.');
        return new StubLlmProvider();
      case 'stub':
      default:
        return new StubLlmProvider();
    }
  })();

  const tokens = createTokenService({
    accessTokenSecret: env.JWT_SECRET,
    refreshTokenSecret: env.REFRESH_TOKEN_SECRET,
    accessTokenTtl: env.JWT_EXPIRES_IN,
    refreshTokenTtl: env.REFRESH_TOKEN_EXPIRES_IN,
    issuer: 'hukukos',
    audience: 'hukukos-api',
  });

  return { env, log, sources, retriever, llm, tokens };
}
