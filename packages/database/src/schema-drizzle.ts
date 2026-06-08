/**
 * Drizzle-kit schema entry.
 *
 * Mirrors `./schema.ts` but uses `.ts` extensions so the
 * CJS-based drizzle-kit loader (which does not follow ESM `.js`
 * extension imports) can walk the dependency graph. This file is
 * NOT compiled — it is consumed only by drizzle-kit at generate /
 * migrate time.
 */
export * from './schema/enums.ts';
export * from './schema/users.ts';
export * from './schema/organizations.ts';
export * from './schema/legal_matters.ts';
export * from './schema/legal_sources.ts';
export * from './schema/documents.ts';
export * from './schema/agent.ts';
export * from './schema/precedent-feedback.ts';
export * from './schema/matter-precedents.ts';
