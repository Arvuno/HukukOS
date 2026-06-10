/**
 * Repository barrel.
 *
 * Re-exports every domain repository so callers can import from a
 * single entry: `import { createLegalMatter } from '@hukukos/database/repositories'`.
 */
export * from './matters';
export * from './documents';
export * from './evidence';
export * from './evidence-checklist';
export * from './sources';
export * from './agent';
export * from './audit';
export * from './precedent-feedback';
export * from './matter-precedents';
