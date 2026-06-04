import { ok, type Result } from '@hukukos/core';
import type { ArticleRef, CaseDecision, LegalPassage, StatuteRef } from '@hukukos/legal-dsl';
import type { LegalSourceAdapter } from '../adapter.js';

/**
 * FixtureAdapter
 *
 * Returns a small in-memory set of well-known provisions and case summaries.
 * Useful for development, tests, and as a guaranteed fallback when network
 * sources are unavailable. Never use in production for actual legal advice.
 */
export class FixtureAdapter implements LegalSourceAdapter {
  public readonly id: string;
  public readonly displayName: string;
  public readonly requiresNetwork = false;

  private readonly statutes = new Map<string, { title: string; passages: LegalPassage[] }>();
  private readonly cases: CaseDecision[];

  constructor(opts: { id: string; displayName: string; statutes?: Record<string, { title: string; passages: LegalPassage[] }>; cases?: CaseDecision[] }) {
    this.id = opts.id;
    this.displayName = opts.displayName;
    if (opts.statutes) for (const [k, v] of Object.entries(opts.statutes)) this.statutes.set(k, v);
    this.cases = opts.cases ?? [];
  }

  async health(): Promise<Result<{ ok: true; latencyMs: number }, never>> {
    return ok({ ok: true, latencyMs: 0 });
  }

  async search(query: string, opts?: { limit?: number }): Promise<Result<LegalPassage[], never>> {
    const limit = opts?.limit ?? 5;
    const q = query.toLowerCase();
    const out: LegalPassage[] = [];
    for (const { passages } of this.statutes.values()) {
      for (const p of passages) {
        if (p.quote.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)) {
          out.push(p);
        }
      }
    }
    return ok(out.slice(0, limit));
  }

  async getStatute(ref: StatuteRef): Promise<Result<LegalPassage[], never>> {
    const key = `${ref.kind}:${ref.number}`;
    return ok(this.statutes.get(key)?.passages ?? []);
  }

  async getArticle(ref: ArticleRef): Promise<Result<LegalPassage, never>> {
    const key = `${ref.statute.kind}:${ref.statute.number}`;
    const passages = this.statutes.get(key)?.passages ?? [];
    const found = passages.find((p) => {
      const r = p.ref as ArticleRef;
      return r.statute?.number === ref.statute.number && r.article === ref.article;
    });
    if (!found) {
      throw new Error(`Article not found: ${ref.statute.number} m. ${ref.article}`);
    }
    return ok(found);
  }

  async searchCases(query: string, opts?: { limit?: number }): Promise<Result<CaseDecision[], never>> {
    const limit = opts?.limit ?? 5;
    const q = query.toLowerCase();
    return ok(
      this.cases
        .filter((c) => c.title.toLowerCase().includes(q) || (c.summary?.toLowerCase().includes(q) ?? false))
        .slice(0, limit),
    );
  }
}
