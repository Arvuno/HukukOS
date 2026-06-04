import { describe, it, expect } from 'vitest';
import { createHukukosMcpServer } from './tools.js';
import { SourceRegistry, FixtureAdapter } from '@hukukos/legal-sources';
import { HybridRetriever, HashEmbeddingProvider, InMemoryVectorStore } from '@hukukos/rag';
import { StubLlmProvider } from '@hukukos/agent-engine';

function fixture() {
  return new FixtureAdapter({
    id: 'fixture',
    displayName: 'Fixture',
    statutes: {
      'kanun:6098': {
        title: 'TBK',
        passages: [
          {
            sourceId: 'TBK-11',
            ref: { source: 'mevzuat', number: '6098', kind: 'kanun' },
            title: 'TBK m. 11',
            quote: 'Sözleşme serbestisi.',
            retrievedAt: '2026-06-03T00:00:00Z',
          },
        ],
      },
    },
  });
}

function deps() {
  const sources = new SourceRegistry().register(fixture());
  const retriever = new HybridRetriever(
    sources,
    new HashEmbeddingProvider(64),
    new InMemoryVectorStore(),
  );
  return { sources, retriever, llm: new StubLlmProvider(['[1] Sözleşme serbestisi.']) };
}

describe('HukukOS MCP server', () => {
  it('registers and lists tools', async () => {
    const { server } = createHukukosMcpServer(deps());
    // Smoke check that the server is constructed without throwing.
    expect(server).toBeDefined();
  });
});
