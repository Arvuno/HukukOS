/**
 * Schema barrel — single source of truth for the database schema.
 *
 * Re-exports every table, enum, and inferred type from `./schema/`
 * in dependency order. See `./schema/index.ts` for the rationale.
 *
 * Runtime imports use ESM `.js` extensions; the build emits to `dist/`
 * and consuming packages import the compiled output.
 *
 * Drizzle-kit reads from `./schema-drizzle.ts` instead (same
 * structure, `.ts` extensions) because its CJS loader does not
 * follow ESM `.js` extensions.
 */
export * from './schema/index.js';
