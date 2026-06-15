import type { Env } from './config.js';
import type { LlmProvider } from '@hukukos/agent-engine';
import { StubLlmProvider } from '@hukukos/agent-engine';
import {
  createLogger,
  createMetrics,
  createErrorTracker,
  type MetricsRegistry,
  type ErrorTracker,
} from '@hukukos/observability';
import { SourceRegistry, FixtureAdapter } from '@hukukos/legal-sources';
import { HashEmbeddingProvider, InMemoryVectorStore, HybridRetriever } from '@hukukos/rag';
import { createTokenService, type TokenService } from '@hukukos/auth';
import {
  createDatabase,
  type Database,
  PrecedentFeedbackRepository,
  MatterPrecedentsRepository,
} from '@hukukos/database';
import {
  AgentEngine,
  createBundledWorkflowRegistry,
  createBuiltInToolRegistry,
  InMemoryAgentRunStore,
  type WorkflowRegistry,
  type AgentRunStore,
} from '@hukukos/agent-engine';
import type { AuditService } from './middleware/index.js';
import { PrecedentRunService } from './services/precedent-runs.js';

export interface AppContainer {
  env: Env;
  log: ReturnType<typeof createLogger>;
  metrics: MetricsRegistry;
  errorTracker: ErrorTracker;
  sources: SourceRegistry;
  retriever: HybridRetriever;
  llm: LlmProvider;
  tokens: TokenService;
  db: Database | null;
  precedentFeedback: PrecedentFeedbackRepository | null;
  matterPrecedents: MatterPrecedentsRepository | null;
  engine: AgentEngine | null;
  engineRegistry: WorkflowRegistry | null;
  engineStore: AgentRunStore | null;
  precedentRuns: PrecedentRunService | null;
  audit: AuditService;
}

export function buildContainer(env: Env): AppContainer {
  const log = createLogger({ service: env.SERVICE_NAME, level: env.LOG_LEVEL });
  const metrics = createMetrics({ service: env.SERVICE_NAME });
  const errorTracker = createErrorTracker({
    adapter: env.ERROR_TRACKING_ADAPTER,
    dsn: env.ERROR_TRACKING_DSN,
    service: env.SERVICE_NAME,
    log,
  });
  const audit: AuditService = {
    async record() {
      return undefined;
    },
  };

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

  // Database (optional — when DATABASE_URL is set we wire the precedent
  // feedback + matter precedents repos; otherwise the API runs in a
  // no-db mode where precedent persist endpoints return 503).
  let db: Database | null = null;
  if (env.DATABASE_URL) {
    try {
      const handle = createDatabase({ url: env.DATABASE_URL });
      db = handle.db;
    } catch (err) {
      // eslint-disable-next-line no-console
      log.warn({ err }, 'database init failed; precedent persist endpoints will be disabled');
    }
  } else {
    log.info('DATABASE_URL not set — precedent persist endpoints disabled');
  }
  const precedentFeedback = db ? new PrecedentFeedbackRepository(db) : null;
  const matterPrecedents = db ? new MatterPrecedentsRepository(db) : null;

  // Engine + workflow registry. The AgentEngine is built from the
  // bundled workflow registry + built-in tool registry. If anything
  // fails to initialize we leave it as null and the precedent run
  // endpoints will return 503.
  let engine: AgentEngine | null = null;
  let engineRegistry: WorkflowRegistry | null = null;
  let engineStore: AgentRunStore | null = null;
  try {
    engineStore = new InMemoryAgentRunStore();
    engineRegistry = createBundledWorkflowRegistry();
    const tools = createBuiltInToolRegistry();
    engine = new AgentEngine({
      llm,
      tools,
      workflows: engineRegistry,
      store: engineStore,
      logger: log,
    });
    log.info({ workflowCount: engineRegistry.list().length }, 'agent engine ready');
  } catch (err) {
    log.warn({ err }, 'agent engine init failed; precedent run endpoints will be disabled');
    engine = null;
    engineRegistry = null;
    engineStore = null;
  }
  const precedentRuns =
    engine && engineRegistry && engineStore
      ? new PrecedentRunService({ engine, registry: engineRegistry, store: engineStore })
      : null;

  return {
    env,
    log,
    metrics,
    errorTracker,
    sources,
    retriever,
    llm,
    tokens,
    db,
    precedentFeedback,
    matterPrecedents,
    engine,
    engineRegistry,
    engineStore,
    precedentRuns,
    audit,
  };
}
