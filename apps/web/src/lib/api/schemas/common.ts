import { z } from 'zod';

export const IsoDateString = z.string().datetime({ offset: true });
export const Id = z.string().min(1);
export const NonEmptyString = z.string().min(1);

export const Pagination = z.object({
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
});

export const ApiError = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type ApiErrorT = z.infer<typeof ApiError>;

export const HealthResponse = z.object({
  status: z.enum(['ok', 'degraded', 'down']),
  version: z.string(),
  uptime: z.number().nonnegative(),
});
export type HealthResponseT = z.infer<typeof HealthResponse>;
