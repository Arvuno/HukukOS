import { z } from 'zod';
import { Id, IsoDateString, NonEmptyString } from './common';

export const McpToken = z.object({
  id: Id,
  label: NonEmptyString,
  prefix: NonEmptyString,
  scopes: z.array(NonEmptyString),
  createdAt: IsoDateString,
  lastUsedAt: IsoDateString.optional(),
  expiresAt: IsoDateString.optional(),
});
export type McpTokenT = z.infer<typeof McpToken>;

export const McpTokenList = z.array(McpToken);

export const McpTokenCreate = z.object({
  label: NonEmptyString,
  scopes: z.array(NonEmptyString).min(1),
  expiresAt: IsoDateString.optional(),
});
export type McpTokenCreateT = z.infer<typeof McpTokenCreate>;

export const McpTokenCreateResponse = McpToken.extend({ secret: NonEmptyString });
export type McpTokenCreateResponseT = z.infer<typeof McpTokenCreateResponse>;
