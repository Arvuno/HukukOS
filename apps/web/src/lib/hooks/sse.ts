export interface SseStreamOptions<T> {
  url: string;
  onEvent: (event: T) => void;
  onError?: (err: unknown) => void;
  factory?: () => EventSource;
  signal?: AbortSignal;
}

export function createSseStream<T>(opts: SseStreamOptions<T>): () => void {
  const factory = opts.factory ?? (() => new EventSource(opts.url));
  const es = factory();
  es.onmessage = (e: MessageEvent) => {
    try { opts.onEvent(JSON.parse(e.data) as T); }
    catch (err) { opts.onError?.(err); }
  };
  es.onerror = (e) => { opts.onError?.(e); };
  opts.signal?.addEventListener('abort', () => es.close());
  return () => es.close();
}
