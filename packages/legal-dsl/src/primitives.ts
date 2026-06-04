/**
 * Shared zod primitives used across the Legal DSL.
 *
 * Kept separate so individual entity files can import lightweight building
 * blocks without pulling the whole module graph.
 */
import { z } from 'zod';

/** ISO 8601 timestamp (e.g. `2026-01-01T12:00:00.000Z`). */
export const ISODateTimeSchema = z
  .string()
  .min(20)
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/,
    'Expected an ISO 8601 timestamp',
  );

/** ISO 8601 date (no time component). */
export const ISODateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected an ISO 8601 date (YYYY-MM-DD)');

/** Free-form short label. Use for human-readable tags. */
export const ShortLabelSchema = z.string().min(1).max(128);

/** Free-form long text, capped to keep persistence costs bounded. */
export const LongTextSchema = z.string().min(1).max(20_000);

/** Currency amount represented as a string to avoid float drift. */
export const MoneyAmountSchema = z.object({
  /** Decimal string with at most 2 fraction digits. */
  amount: z.string().regex(/^-?\d+(?:\.\d{1,2})?$/, 'Amount must be a decimal string'),
  /** ISO 4217 currency code. */
  currency: z.string().length(3).regex(/^[A-Z]{3}$/, 'Currency must be ISO 4217 (e.g. TRY)'),
});
export type MoneyAmount = z.infer<typeof MoneyAmountSchema>;

/** Open metadata bag. Adapters MAY attach extra fields here. */
export const MetadataSchema = z.record(z.string(), z.unknown());
export type Metadata = z.infer<typeof MetadataSchema>;

/** Confidence score on a 0..1 scale. */
export const ConfidenceSchema = z.number().min(0).max(1);
