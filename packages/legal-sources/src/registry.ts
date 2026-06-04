import type { LegalSourceAdapter, LegalSourceRegistry } from './adapter.js';

export class SourceRegistry implements LegalSourceRegistry {
  private readonly adapters = new Map<string, LegalSourceAdapter>();

  register(adapter: LegalSourceAdapter): this {
    if (this.adapters.has(adapter.id)) {
      throw new Error(`Legal source adapter already registered: ${adapter.id}`);
    }
    this.adapters.set(adapter.id, adapter);
    return this;
  }

  list(): readonly LegalSourceAdapter[] {
    return Array.from(this.adapters.values());
  }

  get(id: string): LegalSourceAdapter | undefined {
    return this.adapters.get(id);
  }
}
