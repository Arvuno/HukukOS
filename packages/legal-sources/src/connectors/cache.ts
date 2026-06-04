/**
 * In-memory cache for fetched source bodies.
 *
 * The cache is keyed by a stable string derived from `sourceId` and
 * `externalId`; values are full `SourceFetchResult`s. The cache is
 * intentionally local — production deployments swap it for a Redis or
 * PostgreSQL-backed implementation that respects ETag / Last-Modified.
 *
 * **Why an interface?** Some connectors will run inside the API, some
 * inside the worker. Each environment supplies its own cache implementation
 * via constructor injection so the connectors themselves stay portable.
 */
import type { SourceFetchResult } from './types.js';

export interface SourceCache {
  get(key: string): Promise<SourceFetchResult | undefined>;
  set(key: string, value: SourceFetchResult, ttlMs?: number): Promise<void>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
}

interface CacheEntry {
  value: SourceFetchResult;
  expiresAt: number;
}

/**
 * Default in-memory implementation. Bounded by entry count (FIFO eviction)
 * so a runaway connector cannot exhaust memory. Production deployments
 * should prefer a Redis-backed implementation.
 */
export class InMemorySourceCache implements SourceCache {
  private readonly store = new Map<string, CacheEntry>();

  constructor(
    private readonly maxEntries = 1024,
    private readonly defaultTtlMs = 60 * 60 * 1000,
    private readonly clock: () => number = Date.now,
  ) {}

  async get(key: string): Promise<SourceFetchResult | undefined> {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt <= this.clock()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  async set(key: string, value: SourceFetchResult, ttlMs?: number): Promise<void> {
    if (this.store.size >= this.maxEntries) {
      // FIFO eviction — the oldest entry by insertion order is dropped.
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: this.clock() + (ttlMs ?? this.defaultTtlMs),
    });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async clear(): Promise<void> {
    this.store.clear();
  }
}

/** Compose a stable cache key from a source id and its external id. */
export function cacheKey(sourceId: string, externalId: string): string {
  return `${sourceId}::${externalId}`;
}
