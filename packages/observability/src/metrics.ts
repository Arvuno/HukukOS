type MetricTags = Record<string, string>;
type InputTags = Record<string, string | number | boolean | undefined>;

export interface Metrics {
  counter(name: string, value?: number, tags?: InputTags): void;
  gauge(name: string, value: number, tags?: InputTags): void;
  histogram(name: string, value: number, tags?: InputTags): void;
  timing(name: string, startMs: number, tags?: InputTags): void;
}

export interface MetricsRegistry extends Metrics {
  renderPrometheus(): string;
  reset(): void;
}

interface CounterSample {
  name: string;
  value: number;
  tags: MetricTags;
}

interface GaugeSample {
  name: string;
  value: number;
  tags: MetricTags;
}

interface HistogramSample {
  name: string;
  count: number;
  sum: number;
  buckets: number[];
  bucketCounts: number[];
  tags: MetricTags;
}

const DEFAULT_HISTOGRAM_BUCKETS = [5, 10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000];

function normalizeTags(defaultTags: MetricTags, tags?: InputTags): MetricTags {
  const normalized: MetricTags = { ...defaultTags };
  for (const [key, value] of Object.entries(tags ?? {})) {
    if (value === undefined) continue;
    normalized[key] = String(value);
  }
  return normalized;
}

function serializeTags(tags: MetricTags): string {
  return Object.entries(tags)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('|');
}

function renderLabels(tags: MetricTags): string {
  const entries = Object.entries(tags).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return '';
  return `{${entries
    .map(([key, value]) => `${key}="${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`)
    .join(',')}}`;
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(6).replace(/\.?0+$/, '');
}

class InMemoryMetricsRegistry implements MetricsRegistry {
  private readonly counters = new Map<string, CounterSample>();
  private readonly gauges = new Map<string, GaugeSample>();
  private readonly histograms = new Map<string, HistogramSample>();

  constructor(
    private readonly defaultTags: MetricTags,
    private readonly defaultBuckets: number[],
  ) {}

  counter(name: string, value = 1, tags?: InputTags): void {
    const normalizedTags = normalizeTags(this.defaultTags, tags);
    const key = `${name}|${serializeTags(normalizedTags)}`;
    const existing = this.counters.get(key);

    if (existing) {
      existing.value += value;
      return;
    }

    this.counters.set(key, { name, value, tags: normalizedTags });
  }

  gauge(name: string, value: number, tags?: InputTags): void {
    const normalizedTags = normalizeTags(this.defaultTags, tags);
    const key = `${name}|${serializeTags(normalizedTags)}`;
    this.gauges.set(key, { name, value, tags: normalizedTags });
  }

  histogram(name: string, value: number, tags?: InputTags): void {
    const normalizedTags = normalizeTags(this.defaultTags, tags);
    const key = `${name}|${serializeTags(normalizedTags)}`;
    const existing = this.histograms.get(key) ?? {
      name,
      count: 0,
      sum: 0,
      buckets: [...this.defaultBuckets],
      bucketCounts: new Array(this.defaultBuckets.length).fill(0),
      tags: normalizedTags,
    };

    existing.count += 1;
    existing.sum += value;
    for (let idx = 0; idx < existing.buckets.length; idx += 1) {
      if (value <= existing.buckets[idx]!) {
        existing.bucketCounts[idx] += 1;
      }
    }

    this.histograms.set(key, existing);
  }

  timing(name: string, startMs: number, tags?: InputTags): void {
    this.histogram(name, Date.now() - startMs, tags);
  }

  renderPrometheus(): string {
    const lines: string[] = [];

    const countersByName = new Map<string, CounterSample[]>();
    for (const sample of this.counters.values()) {
      const bucket = countersByName.get(sample.name) ?? [];
      bucket.push(sample);
      countersByName.set(sample.name, bucket);
    }

    for (const [name, samples] of countersByName.entries()) {
      lines.push(`# HELP ${name} Counter ${name}`);
      lines.push(`# TYPE ${name} counter`);
      for (const sample of samples) {
        lines.push(`${name}${renderLabels(sample.tags)} ${formatNumber(sample.value)}`);
      }
    }

    const gaugesByName = new Map<string, GaugeSample[]>();
    for (const sample of this.gauges.values()) {
      const bucket = gaugesByName.get(sample.name) ?? [];
      bucket.push(sample);
      gaugesByName.set(sample.name, bucket);
    }

    for (const [name, samples] of gaugesByName.entries()) {
      lines.push(`# HELP ${name} Gauge ${name}`);
      lines.push(`# TYPE ${name} gauge`);
      for (const sample of samples) {
        lines.push(`${name}${renderLabels(sample.tags)} ${formatNumber(sample.value)}`);
      }
    }

    const histogramsByName = new Map<string, HistogramSample[]>();
    for (const sample of this.histograms.values()) {
      const bucket = histogramsByName.get(sample.name) ?? [];
      bucket.push(sample);
      histogramsByName.set(sample.name, bucket);
    }

    for (const [name, samples] of histogramsByName.entries()) {
      lines.push(`# HELP ${name} Histogram ${name}`);
      lines.push(`# TYPE ${name} histogram`);
      for (const sample of samples) {
        for (let idx = 0; idx < sample.buckets.length; idx += 1) {
          const bucketTags = { ...sample.tags, le: String(sample.buckets[idx]) };
          lines.push(
            `${name}_bucket${renderLabels(bucketTags)} ${formatNumber(sample.bucketCounts[idx] ?? 0)}`,
          );
        }
        lines.push(
          `${name}_bucket${renderLabels({ ...sample.tags, le: '+Inf' })} ${formatNumber(sample.count)}`,
        );
        lines.push(`${name}_sum${renderLabels(sample.tags)} ${formatNumber(sample.sum)}`);
        lines.push(`${name}_count${renderLabels(sample.tags)} ${formatNumber(sample.count)}`);
      }
    }

    return `${lines.join('\n')}\n`;
  }

  reset(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
  }
}

export function createMetrics(options: {
  service: string;
  defaultTags?: InputTags;
  histogramBuckets?: number[];
}): MetricsRegistry {
  const defaultTags = normalizeTags({ service: options.service }, options.defaultTags);
  return new InMemoryMetricsRegistry(
    defaultTags,
    options.histogramBuckets ?? DEFAULT_HISTOGRAM_BUCKETS,
  );
}

export function noopMetrics(): MetricsRegistry {
  return new InMemoryMetricsRegistry({}, DEFAULT_HISTOGRAM_BUCKETS);
}

export function recordProcessMetrics(metrics: Metrics): void {
  metrics.gauge('process_uptime_seconds', Math.floor(process.uptime()));
  metrics.gauge('process_resident_memory_bytes', process.memoryUsage().rss);
  metrics.gauge('process_heap_used_bytes', process.memoryUsage().heapUsed);
}
