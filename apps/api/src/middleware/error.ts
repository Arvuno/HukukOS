/**
 * Error envelope and global error handler.
 *
 * Every error response is shaped as:
 *
 *   {
 *     "error": {
 *       "code": "VALIDATION_ERROR",
 *       "message": "title is required",
 *       "details": { "field": "title" },
 *       "request_id": "uuid"
 *     }
 *   }
 *
 * Stack traces are NEVER returned to the client. The full error is
 * always logged via the Fastify logger.
 */
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { HukukOSError, ValidationError, NotFoundError, AuthError } from '@hukukos/core';
import type { AppContainer } from '../container.js';

export interface ErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown> | unknown[] | undefined;
  request_id: string;
}

function flattenZod(err: ZodError): { message: string; details: unknown[] } {
  return {
    message: 'Request payload failed validation',
    details: err.errors.map((e) => ({
      path: e.path,
      code: e.code,
      message: e.message,
    })),
  };
}

export function errorBody(req: FastifyRequest, err: unknown): ErrorBody {
  const requestId = req.requestContext?.requestId ?? 'unknown';

  if (err instanceof HukukOSError) {
    return {
      code: err.code,
      message: err.message,
      details: err.details,
      request_id: requestId,
    };
  }
  if (err instanceof ZodError) {
    const f = flattenZod(err);
    return {
      code: 'VALIDATION_ERROR',
      message: f.message,
      details: f.details as unknown as Record<string, unknown>,
      request_id: requestId,
    };
  }
  if (err && typeof err === 'object' && 'code' in err && 'statusCode' in err) {
    const e = err as FastifyError;
    const status = e.statusCode ?? 500;
    return {
      code: typeof e.code === 'string' ? e.code : status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
      message: e.message || 'Request failed',
      request_id: requestId,
    };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: 'Internal error',
    request_id: requestId,
  };
}

function statusFor(err: unknown): number {
  if (err instanceof HukukOSError) return err.statusCode;
  if (err instanceof ZodError) return 400;
  if (err && typeof err === 'object' && 'statusCode' in err) {
    const s = (err as { statusCode?: number }).statusCode;
    if (typeof s === 'number') return s;
  }
  return 500;
}

export function registerErrorHandler(app: FastifyInstance, c: AppContainer): void {
  app.setErrorHandler((err, req, reply: FastifyReply) => {
    const status = statusFor(err);
    const body = errorBody(req, err);
    if (status >= 500) {
      c.errorTracker.captureException(err, {
        requestId: body.request_id,
        service: c.env.SERVICE_NAME,
        tags: {
          route: req.routeOptions?.url ?? req.url,
          method: req.method,
        },
      });
      req.log.error({ err, requestId: body.request_id }, 'unhandled error');
    } else {
      req.log.warn(
        { err: { message: (err as Error).message, code: body.code }, requestId: body.request_id },
        'request failed',
      );
    }
    return reply.code(status).send({ error: body });
  });
}

// Re-export core error classes for convenience.
export { HukukOSError, ValidationError, NotFoundError, AuthError };
