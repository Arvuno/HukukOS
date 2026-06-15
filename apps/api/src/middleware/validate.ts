/**
 * Body/query/params validation helpers built on Zod.
 *
 * Schemas live next to the route they serve. `validateBody` parses
 * the JSON body and attaches the typed value to `req.body`; failures
 * bubble as `ZodError` and the global error handler maps them to a
 * 400 with the standard envelope.
 */
import type { FastifyRequest } from 'fastify';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { ValidationError } from '@hukukos/core';

export function parseOrThrow<S extends ZodTypeAny>(schema: S, value: unknown, field: string): z.infer<S> {
  const r = schema.safeParse(value);
  if (!r.success) {
    throw new ValidationError(`${field} failed validation`, { field, issues: r.error.errors });
  }
  return r.data;
}

export function getValidated(req: FastifyRequest, key: 'body' | 'query' | 'params', schema: ZodTypeAny): z.infer<typeof schema> {
  const raw = (req as unknown as Record<string, unknown>)[key];
  return parseOrThrow(schema, raw, key) as z.infer<typeof schema>;
}

export { ZodError };
