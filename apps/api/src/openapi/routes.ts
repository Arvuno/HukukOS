/**
 * OpenAPI + Swagger UI routes.
 *
 * The spec is hand-curated under `spec.ts`. We serve:
 *  - GET /v1/docs.json  — the raw spec
 *  - GET /v1/docs       — a tiny HTML viewer (Swagger UI via CDN)
 *  - GET /v1/openapi.json — alias of /v1/docs.json for tooling that
 *    expects the standard path.
 */
import type { FastifyInstance } from 'fastify';
import { openapiSpec } from './spec.js';

const HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>HukukOS API — Docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <style>body { margin: 0; }</style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      window.onload = () => {
        window.ui = SwaggerUIBundle({
          url: '/v1/docs.json',
          dom_id: '#swagger-ui',
          deepLinking: true,
        });
      };
    </script>
  </body>
</html>`;

export function registerOpenApiRoutes(app: FastifyInstance): void {
  app.get(
    '/v1/docs',
    {
      config: { public: true },
    },
    async (_req, reply) => {
      reply.type('text/html; charset=utf-8');
      return reply.send(HTML);
    },
  );

  app.get(
    '/v1/docs.json',
    { config: { public: true } },
    async () => openapiSpec,
  );

  app.get(
    '/v1/openapi.json',
    { config: { public: true } },
    async () => openapiSpec,
  );
}
