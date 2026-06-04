import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ValidationError } from '@hukukos/core';
import { TemplateSchema, type Template } from './types.js';
import { validateTemplate } from './validator.js';

export interface LoadOptions {
  /** Mandatory absolute path to the built-in templates root. */
  builtInDir: string;
  /** Optional absolute paths to override roots (colon-separated in env). */
  overrideDirs?: string[];
}

/**
 * Read all template JSONs from a root directory.
 *
 * Layout: `<root>/<template_id>/<semver>.json`. Hidden files and dotfiles
 * are skipped. Non-directory entries are skipped silently.
 */
function readRoot(root: string): Template[] {
  const out: Template[] = [];
  let entries: string[];
  try {
    entries = readdirSync(root);
  } catch {
    return out; // missing root = empty
  }
  for (const id of entries) {
    if (id.startsWith('.')) continue;
    const idDir = join(root, id);
    if (!statSync(idDir).isDirectory()) continue;
    for (const file of readdirSync(idDir)) {
      if (!file.endsWith('.json')) continue;
      const raw = readFileSync(join(idDir, file), 'utf8');
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch (e) {
        throw new ValidationError(
          `invalid JSON in ${join(idDir, file)}: ${(e as Error).message}`,
          { code: 'TEMPLATE_SCHEMA_INVALID', file: join(idDir, file) },
        );
      }
      const parsed = TemplateSchema.safeParse(json);
      if (!parsed.success) {
        throw new ValidationError(
          `template schema validation failed for ${join(idDir, file)}: ${parsed.error.message}`,
          { code: 'TEMPLATE_SCHEMA_INVALID', file: join(idDir, file), issues: parsed.error.issues },
        );
      }
      out.push(parsed.data);
    }
  }
  return out;
}

/** Semver compare: returns -1 / 0 / 1. */
function semverCmp(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da < db) return -1;
    if (da > db) return 1;
  }
  return 0;
}

/**
 * Walk built-in + override roots. For each `(template_id)` keep the highest
 * semver. Conflicts at the same version are a hard error.
 *
 * The returned list is not deduped across ids — the registry is responsible
 * for indexing by id.
 */
export function loadFromRoots(opts: LoadOptions): Template[] {
  const builtIn = readRoot(opts.builtInDir);
  const overrides = (opts.overrideDirs ?? []).flatMap((d) => readRoot(d));
  const byId = new Map<string, Template[]>();
  for (const t of [...builtIn, ...overrides]) {
    const list = byId.get(t.template_id) ?? [];
    list.push(t);
    byId.set(t.template_id, list);
  }
  const result: Template[] = [];
  for (const [id, list] of byId) {
    list.sort((a, b) => semverCmp(a.version, b.version));
    for (let i = 0; i < list.length - 1; i++) {
      if (list[i]!.version === list[i + 1]!.version) {
        throw new ValidationError(
          `template version conflict: ${id}@${list[i]!.version} appears in multiple roots`,
          { code: 'TEMPLATE_VERSION_CONFLICT', template_id: id, version: list[i]!.version },
        );
      }
    }
    result.push(list[list.length - 1]!); // highest semver wins
  }

  // Run the semantic validator on every loaded template. The loader
  // fails fast on the first violation, matching the spec §9 contract
  // ("the validator runs on every load").
  const knownIds = new Set(result.map((t) => t.template_id));
  for (const t of result) {
    validateTemplate(t, knownIds);
  }
  return result;
}
