/**
 * MCP resources.
 *
 *   hukukos://matters/:id       — single matter aggregate
 *   hukukos://documents/:id     — single document + latest version
 *   hukukos://sources/:id       — single legal source
 *   hukukos://templates/:id     — single document template
 *
 * Resources are read-only, addressable by URI, and fetched from
 * the HukukOS API. They never duplicate business logic — they
 * return what the API returns, surfaced as text resource contents.
 */
import {
  ListResourceTemplatesRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  type ReadResourceResult,
  type ListResourcesResult,
  type ListResourceTemplatesResult,
} from '@modelcontextprotocol/sdk/types.js';
import type { Server } from '@modelcontextprotocol/sdk/server/index.js';
import type { HukukosApiClient } from './api-client.js';

export const HUKUKOS_URI_SCHEMES = {
  matter: 'hukukos://matters/',
  document: 'hukukos://documents/',
  source: 'hukukos://sources/',
  template: 'hukukos://templates/',
} as const;

/** Resource templates exposed by the server. */
export const RESOURCE_TEMPLATES = [
  {
    name: 'matter',
    uriTemplate: 'hukukos://matters/{id}',
    description: 'A HukukOS legal matter aggregate (id, status, DSL, events).',
    mimeType: 'application/json',
  },
  {
    name: 'document',
    uriTemplate: 'hukukos://documents/{id}',
    description: 'A HukukOS generated document, including the latest body and version history.',
    mimeType: 'application/json',
  },
  {
    name: 'source',
    uriTemplate: 'hukukos://sources/{id}',
    description: 'A registered legal source (kanun, yonetmelik, etc.) and its authority.',
    mimeType: 'application/json',
  },
  {
    name: 'template',
    uriTemplate: 'hukukos://templates/{id}',
    description: 'A document template registered in the HukukOS template library.',
    mimeType: 'application/json',
  },
] as const;

function idFrom(uri: string, prefix: string): string | null {
  if (!uri.startsWith(prefix)) return null;
  return uri.slice(prefix.length);
}

function errResult(uri: string, message: string): ReadResourceResult {
  return {
    contents: [
      {
        uri,
        mimeType: 'application/json',
        text: JSON.stringify({ error: message, uri }, null, 2),
      },
    ],
  };
}

export function registerResources(server: Server, client: HukukosApiClient): void {
  server.setRequestHandler(ListResourcesRequestSchema, async (): Promise<ListResourcesResult> => {
    return {
      resources: RESOURCE_TEMPLATES.map((t) => ({
        name: t.name,
        uri: t.uriTemplate.replace(/\{[^}]+\}/, ':id'),
        description: t.description,
        mimeType: t.mimeType,
      })),
    };
  });

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async (): Promise<ListResourceTemplatesResult> => {
    return {
      resourceTemplates: RESOURCE_TEMPLATES.map((t) => ({
        name: t.name,
        uriTemplate: t.uriTemplate,
        description: t.description,
        mimeType: t.mimeType,
      })),
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (req): Promise<ReadResourceResult> => {
    const uri = req.params.uri;
    if (uri.startsWith(HUKUKOS_URI_SCHEMES.matter)) {
      const id = idFrom(uri, HUKUKOS_URI_SCHEMES.matter);
      if (!id) return errResult(uri, 'Missing matter id');
      try {
        const matter = await client.getMatter(id);
        return {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(matter, null, 2),
            },
          ],
        };
      } catch (err) {
        return errResult(
          uri,
          `Failed to fetch matter ${id}: ${(err as Error).message ?? 'unknown'}`,
        );
      }
    }
    if (uri.startsWith(HUKUKOS_URI_SCHEMES.document)) {
      const id = idFrom(uri, HUKUKOS_URI_SCHEMES.document);
      if (!id) return errResult(uri, 'Missing document id');
      try {
        const doc = await client.getDocument(id);
        return {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(doc, null, 2),
            },
          ],
        };
      } catch (err) {
        return errResult(
          uri,
          `Failed to fetch document ${id}: ${(err as Error).message ?? 'unknown'}`,
        );
      }
    }
    if (uri.startsWith(HUKUKOS_URI_SCHEMES.source)) {
      const id = idFrom(uri, HUKUKOS_URI_SCHEMES.source);
      if (!id) return errResult(uri, 'Missing source id');
      try {
        const src = await client.getSource(id);
        return {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(src, null, 2),
            },
          ],
        };
      } catch (err) {
        return errResult(
          uri,
          `Failed to fetch source ${id}: ${(err as Error).message ?? 'unknown'}`,
        );
      }
    }
    if (uri.startsWith(HUKUKOS_URI_SCHEMES.template)) {
      const id = idFrom(uri, HUKUKOS_URI_SCHEMES.template);
      if (!id) return errResult(uri, 'Missing template id');
      try {
        const tpl = await client.getTemplate(id);
        return {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(tpl, null, 2),
            },
          ],
        };
      } catch (err) {
        return errResult(
          uri,
          `Failed to fetch template ${id}: ${(err as Error).message ?? 'unknown'}`,
        );
      }
    }
    return errResult(uri, `Unsupported URI scheme: ${uri}`);
  });
}
