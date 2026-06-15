/**
 * Matter routes — the root legal matter aggregate.
 *
 *   POST   /v1/matters         — create a new matter (or "intake" it from a story)
 *   GET    /v1/matters         — list the caller's matters
 *   GET    /v1/matters/:id     — fetch a single matter
 *   PATCH  /v1/matters/:id     — replace the matter's structured DSL
 *   POST   /v1/matters/:id/intake — append a user story to a draft matter
 */
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { NotFoundError, PermissionError } from '@hukukos/core';
import type { AppContainer } from '../container.js';
import { requireDb } from '../middleware/db.js';
import { getValidated } from '../middleware/validate.js';
import {
  createLegalMatter,
  getLegalMatter,
  listLegalMatters,
  updateLegalMatterDsl,
  appendMatterEvent,
} from '@hukukos/database';
import { requirePermission } from '../middleware/auth.js';

const JurisdictionSchema = z.enum(['TR', 'EU', 'INTL']);

const CreateMatterBody = z.object({
  title: z.string().min(1).max(200),
  jurisdiction: JurisdictionSchema.default('TR'),
  /** DSL payload. Optional at create-time; the intake endpoint will populate it. */
  structuredDslJson: z.record(z.string(), z.unknown()).default({}),
  dslSchemaVersion: z.string().min(1).max(16).default('1.0'),
  domain: z.string().min(1).max(64).optional(),
  workflowType: z.string().min(1).max(64).optional(),
  status: z.string().min(1).max(64).optional(),
  organizationId: z.string().uuid().nullable().optional(),
});

const UpdateMatterBody = z.object({
  structuredDslJson: z.record(z.string(), z.unknown()),
  dslSchemaVersion: z.string().min(1).max(16).optional(),
  status: z.string().min(1).max(64).optional(),
});

const ListMattersQuery = z.object({
  status: z.string().optional(),
  jurisdiction: JurisdictionSchema.optional(),
  domain: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().uuid().optional(),
});

const IntakeBody = z.object({
  /** Free-form user story. Stored on the matter and emitted as an event. */
  story: z.string().min(3).max(20_000),
  /** Optional DSL update bundled with the intake call. */
  structuredDslJson: z.record(z.string(), z.unknown()).optional(),
});

const IdParams = z.object({ id: z.string().uuid() });

function ensureOwnership(
  matter: { createdBy: string; organizationId: string | null },
  userId: string,
  orgId: string | null,
  isAdmin: boolean,
): void {
  if (isAdmin) return;
  if (matter.createdBy !== userId && (matter.organizationId ?? null) !== orgId) {
    throw new PermissionError('You do not have access to this matter');
  }
}

export async function registerMatterRoutes(app: FastifyInstance, c: AppContainer): Promise<void> {
  // ---------- POST /v1/matters ----------
  app.post(
    '/v1/matters',
    {
      preHandler: requirePermission('cases:write'),
      config: {
        audit: {
          action: 'matter.create',
          resourceKind: 'matter',
          resourceId: (_req, payload) => {
            if (typeof payload === 'object' && payload && 'id' in payload) {
              const v = (payload as { id?: unknown }).id;
              return typeof v === 'string' ? v : null;
            }
            return null;
          },
        },
      },
    },
    async (req) => {
      const body = getValidated(req, 'body', CreateMatterBody);
      const db = requireDb(c);
      const user = req.requestContext.user!;
      const r = await createLegalMatter(db as never, {
        title: body.title,
        jurisdiction: body.jurisdiction,
        domain: body.domain,
        workflowType: body.workflowType,
        status: body.status,
        structuredDslJson: body.structuredDslJson,
        dslSchemaVersion: body.dslSchemaVersion,
        createdBy: user.id,
        organizationId: body.organizationId ?? req.requestContext.organizationId ?? null,
      });
      if (!r.ok) throw r.error;
      const fetched = await getLegalMatter(db as never, r.value.id);
      if (!fetched.ok) throw fetched.error;
      return fetched.value;
    },
  );

  // ---------- GET /v1/matters ----------
  app.get(
    '/v1/matters',
    {
      preHandler: requirePermission('cases:read'),
      config: { public: false },
    },
    async (req) => {
      const db = requireDb(c);
      const q = getValidated(req, 'query', ListMattersQuery);
      const user = req.requestContext.user!;
      const orgId = req.requestContext.organizationId ?? null;
      const rows = await listLegalMatters(db as never, {
        status: q.status,
        jurisdiction: q.jurisdiction,
        domain: q.domain,
        limit: q.limit,
        cursor: q.cursor,
        scope:
          user.role === 'admin'
            ? { kind: 'all' }
            : orgId
              ? { kind: 'org', organizationId: orgId }
              : { kind: 'self', userId: user.id },
      });
      return { items: rows, nextCursor: rows.length === q.limit ? rows[rows.length - 1]?.id ?? null : null };
    },
  );

  // ---------- GET /v1/matters/:id ----------
  app.get<{ Params: { id: string } }>(
    '/v1/matters/:id',
    {
      preHandler: requirePermission('cases:read'),
    },
    async (req) => {
      const { id } = getValidated(req, 'params', IdParams);
      const db = requireDb(c);
      const r = await getLegalMatter(db as never, id);
      if (!r.ok) throw r.error;
      const user = req.requestContext.user!;
      ensureOwnership(r.value as never, user.id, req.requestContext.organizationId ?? null, user.role === 'admin');
      return r.value;
    },
  );

  // ---------- PATCH /v1/matters/:id ----------
  app.patch<{ Params: { id: string } }>(
    '/v1/matters/:id',
    {
      preHandler: requirePermission('cases:write'),
      config: {
        audit: {
          action: 'matter.update',
          resourceKind: 'matter',
          resourceId: (req) => (req.params as { id?: string }).id ?? null,
        },
      },
    },
    async (req) => {
      const db = requireDb(c);
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', UpdateMatterBody);
      const current = await getLegalMatter(db as never, id);
      if (!current.ok) throw current.error;
      const user = req.requestContext.user!;
      ensureOwnership(current.value as never, user.id, req.requestContext.organizationId ?? null, user.role === 'admin');
      const r = await updateLegalMatterDsl(db as never, {
        matterId: id,
        structuredDslJson: body.structuredDslJson,
        dslSchemaVersion: body.dslSchemaVersion,
        status: body.status,
        actorUserId: user.id,
      });
      if (!r.ok) throw r.error;
      const refreshed = await getLegalMatter(db as never, id);
      if (!refreshed.ok) throw refreshed.error;
      return refreshed.value;
    },
  );

  // ---------- POST /v1/matters/:id/intake ----------
  app.post<{ Params: { id: string } }>(
    '/v1/matters/:id/intake',
    {
      preHandler: requirePermission('cases:write'),
      config: {
        audit: {
          action: 'matter.intake',
          resourceKind: 'matter',
          resourceId: (req) => (req.params as { id?: string }).id ?? null,
        },
      },
    },
    async (req) => {
      const db = requireDb(c);
      const { id } = getValidated(req, 'params', IdParams);
      const body = getValidated(req, 'body', IntakeBody);
      const current = await getLegalMatter(db as never, id);
      if (!current.ok) throw current.error;
      const user = req.requestContext.user!;
      ensureOwnership(current.value as never, user.id, req.requestContext.organizationId ?? null, user.role === 'admin');
      const event = await appendMatterEvent(db as never, {
        matterId: id,
        eventType: 'intake',
        payload: { story: body.story, storyLength: body.story.length },
        actorUserId: user.id,
      });
      if (!event.ok) throw event.error;
      // If the caller bundled a DSL payload, persist it.
      if (body.structuredDslJson) {
        const upd = await updateLegalMatterDsl(db as never, {
          matterId: id,
          structuredDslJson: body.structuredDslJson,
          actorUserId: user.id,
        });
        if (!upd.ok) throw upd.error;
      }
      const refreshed = await getLegalMatter(db as never, id);
      if (!refreshed.ok) throw refreshed.error;
      return { matter: refreshed.value, intakeEventId: event.value.id };
    },
  );
}

// Re-export for the swagger generator.
export const MatterSchemas = {
  CreateMatterBody,
  UpdateMatterBody,
  ListMattersQuery,
  IntakeBody,
  IdParams,
};

// Suppress unused-import in some builds.
export { NotFoundError };
