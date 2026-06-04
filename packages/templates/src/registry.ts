import type { Template } from './types.js';

export interface ListOptions {
  /** Include templates that have a `superseded_by` pointer. Default: false. */
  includeDeprecated?: boolean;
}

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
 * In-memory index of loaded Templates, keyed by `template_id` then semver.
 *
 * Built by `fromLoaded()`; downstream callers (selector, section-builder,
 * render) consume the registry rather than the raw list.
 */
export class TemplateRegistry {
  private readonly byId = new Map<string, Template[]>();

  private constructor() {}

  static fromLoaded(templates: Template[]): TemplateRegistry {
    const reg = new TemplateRegistry();
    for (const t of templates) {
      const list = reg.byId.get(t.template_id) ?? [];
      list.push(t);
      reg.byId.set(t.template_id, list);
    }
    for (const list of reg.byId.values()) {
      list.sort((a, b) => semverCmp(a.version, b.version));
    }
    return reg;
  }

  get(id: string, version?: string): Template | undefined {
    const list = this.byId.get(id);
    if (!list || list.length === 0) return undefined;
    if (version) return list.find((t) => t.version === version);
    return list[list.length - 1];
  }

  latest(id: string): Template | undefined {
    const list = this.byId.get(id);
    return list?.[list.length - 1];
  }

  list(options: ListOptions = {}): Template[] {
    const includeDeprecated = options.includeDeprecated ?? false;
    const out: Template[] = [];
    for (const list of this.byId.values()) {
      const active = includeDeprecated ? list : list.filter((t) => !t.superseded_by);
      out.push(...active);
    }
    return out;
  }

  listIds(): string[] {
    return Array.from(this.byId.keys()).sort();
  }

  /** Returns the set of all loaded `template_id` values (for `superseded_by` resolution). */
  knownIds(): Set<string> {
    return new Set(this.byId.keys());
  }
}
