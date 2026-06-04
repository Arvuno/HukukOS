/**
 * Metrics interface — a thin abstraction over counters, gauges, histograms.
 *
 * Concrete implementations can wrap Prometheus, OpenTelemetry, StatsD, or
 * a no-op (the default) for local development. Keep this surface small so
 * packages can record metrics without binding to a specific backend.
 */
export interface Metrics {
  counter(name: string, value?: number, tags?: Record<string, string>): void;
  gauge(name: string, value: number, tags?: Record<string, string>): void;
  histogram(name: string, value: number, tags?: Record<string, string>): void;
  timing(name: string, startMs: number, tags?: Record<string, string>): void;
}

class NoopMetrics implements Metrics {
  counter(): void {}
  gauge(): void {}
  histogram(): void {}
  timing(): void {}
}

export function noopMetrics(): Metrics {
  return new NoopMetrics();
}
