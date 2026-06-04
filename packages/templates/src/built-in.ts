import type { Template } from './types.js';

/**
 * Re-export the bundled built-in templates. The actual JSONs live under
 * `./registry/built-in/<id>/<version>.json` and are loaded at build time
 * via `import.meta.glob` (see `./loader-glob.ts`).
 *
 * Until Task 12 lands, this file is empty. Consumers should depend on
 * the registry/loader directly rather than importing from `built-in`.
 */
export const builtInTemplates: Template[] = [];
