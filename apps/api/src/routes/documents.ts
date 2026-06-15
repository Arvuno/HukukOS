/**
 * Document generation + retrieval routes.
 *
 *   POST /v1/matters/:id/documents   — generate a new draft document
 *   GET  /v1/matters/:id/documents   — list documents for a matter
 *   GET  /v1/documents/:id           — fetch a single document
 *   POST /v1/documents/:id/versions  — append a new version (save draft)
 *   GET  /v1/documents/:id/versions  — list version history
 *   POST /v1/documents/:id/export    — stub for DOCX/PDF export
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { NotFoundError, ValidationError } from '@hukukos/core';
import type { AppContainer } from '../container.js';
import { getValidated } from '../middleware/validate.js';
import { requirePermission } from '../middleware/auth.js';
import { requireDb } from '../middleware/db.js';
import {
  createGeneratedDocument,
  getGeneratedDocument,
  listMatterDocuments,
  appendDocumentVersion,
  listDocumentVersions,
} from '@hukukos/database';
import { getLegalMatter } from '@hukukos/database';

const CreateDocumentBody = z.object({
  documentType: z.string().min(1).max(64),
  title: z.string().min(1).max(200),
  /** Optional, must be a non-empty object. */
  bodyJson: z.record(z.string(), z.unknown()).default({}),
  plainText: z.string().max(200_000).optional(),
  generatedFromSourcesJson: z
    .array(
      z.object({
        sourceId: z.string(),
        locator: z.string().optional(),
        quote: z.string().optional(),
      }),
    )
    .default([]),
  generatedFromEvidenceJson: z
    .array(z.object({ evidenceId: z.string(), locator: z.string().optional() }))
    .default([]),
});

const AppendVersionBody = z.object({
  bodyJson: z.record(z.string(), z.unknown()).default({}),
  plainText: z.string().max(200_000).optional(),
});

const ExportBody = z.object({
  format: z.enum(['docx', 'pdf']),
  version: z.number().int().positive().optional(),
});

const MatterParams = z.object({ id: z.string().uuid() });
const DocParams = z.object({ id: z.string().uuid() });

export async function registerDocumentRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  // POST /v1/matters/:id/documents
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/documents',
    {
      preHandler: requirePermission('documents:write'),
      config: {
        audit: {
          action: 'document.create',
          resourceKind: 'document',
          resourceId: (_req, payload) => {
            if (typeof payload === 'object' && payload && 'id' in payload) {
              const v = (payload as { id?: unknown }).id;
              return typeof v === 'string' ? v : null;
            }
            return null;
          },
          details: (req) => {
            const p = (req.params as { id?: string }).id ?? '';
            return { matterId: p };
          },
        },
      },
    },
    async (req) => {
      const { id } = getValidated(req, 'params', MatterParams);
      const body = getValidated(req, 'body', CreateDocumentBody);
      const db = requireDb(c);
      const user = req.requestContext.user!;
      const m = await getLegalMatter(db as never, id);
      if (!m.ok) throw m.error;
      const r = await createGeneratedDocument(db as never, {
        matterId: id,
        documentType: body.documentType,
        title: body.title,
        generatedFromSourcesJson: body.generatedFromSourcesJson,
        generatedFromEvidenceJson: body.generatedFromEvidenceJson,
        bodyJson: body.bodyJson,
        plainText: body.plainText ?? null,
        createdBy: user.id,
      });
      if (!r.ok) throw r.error;
      const doc = await getGeneratedDocument(db as never, r.value.id);
      if (!doc) throw new ValidationError('Document was not created', { id: r.value.id });
      c.metrics.counter('document_generation_runs_total', 1, {
        document_type: body.documentType,
      });
      c.log.info(
        {
          requestId: req.requestContext.requestId,
          documentId: doc.id,
          matterId: id,
          documentType: body.documentType,
        },
        'document generation recorded',
      );
      return doc;
    },
  );

  // GET /v1/matters/:id/documents
  app.get<{ Params: { id: string } }>(
    '/v1/matters/:id/documents',
    { preHandler: requirePermission('documents:read') },
    async (req) => {
      const db = requireDb(c);
      const { id } = getValidated(req, 'params', MatterParams);
      const items = await listMatterDocuments(db as never, id);
      return { items };
    },
  );

  // GET /v1/documents/:id
  app.get<{ Params: { id: string } }>(
    '/v1/documents/:id',
    { preHandler: requirePermission('documents:read') },
    async (req) => {
      const { id } = getValidated(req, 'params', DocParams);
      const db = requireDb(c);
      const doc = await getGeneratedDocument(db as never, id);
      if (!doc) throw new NotFoundError('GeneratedDocument', id);
      return doc;
    },
  );

  // POST /v1/documents/:id/versions
  app.post<{ Params: { id: string } }>(
    '/v1/documents/:id/versions',
    {
      preHandler: requirePermission('documents:write'),
      config: {
        audit: {
          action: 'document.version.append',
          resourceKind: 'document',
          resourceId: (_req, payload) => {
            if (typeof payload === 'object' && payload) {
              const p = payload as { id?: unknown; documentId?: unknown };
              if (typeof p.id === 'string') return p.id;
              if (typeof p.documentId === 'string') return p.documentId;
            }
            return null;
          },
          details: (req) => {
            const p = (req.params as { id?: string }).id ?? '';
            return { documentId: p };
          },
        },
      },
    },
    async (req) => {
      const { id } = getValidated(req, 'params', DocParams);
      const body = getValidated(req, 'body', AppendVersionBody);
      const db = requireDb(c);
      const user = req.requestContext.user!;
      const r = await appendDocumentVersion(db as never, {
        documentId: id,
        bodyJson: body.bodyJson,
        plainText: body.plainText ?? null,
        createdBy: user.id,
      });
      if (!r.ok) throw r.error;
      return r.value;
    },
  );

  // GET /v1/documents/:id/versions
  app.get<{ Params: { id: string } }>(
    '/v1/documents/:id/versions',
    { preHandler: requirePermission('documents:read') },
    async (req) => {
      const { id } = getValidated(req, 'params', DocParams);
      const db = requireDb(c);
      const items = await listDocumentVersions(db as never, id);
      return { items };
    },
  );

  // POST /v1/documents/:id/export  (stub)
  // Real DOCX/PDF rendering is wired in Task 5.1. For now this just
  // acknowledges the request and returns a "queued" status. Callers
  // can poll the document once the binary export pipeline is in place.
  app.post<{ Params: { id: string } }>(
    '/v1/documents/:id/export',
    {
      preHandler: requirePermission('documents:write'),
      config: {
        audit: {
          action: 'document.export',
          resourceKind: 'document',
          resourceId: (_req, payload) => {
            if (typeof payload === 'object' && payload) {
              const p = payload as { documentId?: unknown };
              if (typeof p.documentId === 'string') return p.documentId;
            }
            return null;
          },
          details: (req) => {
            const p = (req.params as { id?: string }).id ?? '';
            const b = (req.body as { format?: string } | undefined) ?? undefined;
            return { documentId: p, format: b?.format ?? '' };
          },
        },
      },
    },
    async (req) => {
      const { id } = getValidated(req, 'params', DocParams);
      const body = getValidated(req, 'body', ExportBody);
      const db = requireDb(c);
      const doc = await getGeneratedDocument(db as never, id);
      if (!doc) throw new NotFoundError('GeneratedDocument', id);
      c.log.info(
        {
          requestId: req.requestContext.requestId,
          documentId: id,
          format: body.format,
          version: body.version ?? 1,
        },
        'document export queued',
      );
      return {
        format: body.format,
        version: body.version ?? 1,
        documentId: id,
        status: 'queued' as const,
        downloadUrl: null,
      };
    },
  );
}

// Suppress unused-import in some build configs.
export const __DocumentInternals = { appendDocumentVersion, listDocumentVersions };

export const DocumentSchemas = {
  CreateDocumentBody,
  AppendVersionBody,
  ExportBody,
  MatterParams,
  DocParams,
};
