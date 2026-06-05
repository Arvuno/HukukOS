/**
 * Generates `src/lib/api/generated/api-types.d.ts` from the OpenAPI
 * spec maintained in `apps/api/src/openapi/spec.ts`.
 *
 * Why: the API contract is hand-curated today; the Zod schemas in
 * `src/lib/api/schemas/` mirror it by hand. This script produces a
 * TypeScript types-only view of the spec so a future drift check can
 * diff generated types against `z.infer<typeof X>` of the hand-written
 * Zod schemas. Drift detection itself is out of scope for the
 * foundation release.
 *
 * Run: `pnpm --filter @hukukos/web gen:api-types`
 * Output: `src/lib/api/generated/api-types.d.ts` (overwritten).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../../..');
const SPEC_PATH = resolve(ROOT, 'apps/api/src/openapi/spec.ts');
const OUT_PATH = resolve(__dirname, '../src/lib/api/generated/api-types.d.ts');

// `tsx` runs this script with TS support, so a direct import works.
const { openapiSpec } = await import(SPEC_PATH);

const ast = await openapiTS(openapiSpec as Parameters<typeof openapiTS>[0]);
const content = astToString(ast);

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, content, 'utf8');
console.log(`Wrote ${OUT_PATH} (${content.length} bytes)`);
