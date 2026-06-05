import { describe, it, expect, vi } from 'vitest';
import { createSseStream } from '@/lib/hooks/sse';

class FakeEventSource {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  close = vi.fn();
  emit(data: string) { this.onmessage?.({ data } as MessageEvent); }
  fail(e: Event) { this.onerror?.(e); }
}

describe('createSseStream', () => {
  it('emits parsed JSON events to onEvent and returns a close fn', () => {
    const source = new FakeEventSource();
    const events: unknown[] = [];
    const close = createSseStream<{ type: string; runId: string }>({
      url: '/v1/agent-runs/abc/events',
      factory: () => source as unknown as EventSource,
      onEvent: (e) => events.push(e),
    });
    source.emit(JSON.stringify({ type: 'step:started', runId: 'abc' }));
    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({ type: 'step:started', runId: 'abc' });
    close();
    expect(source.close).toHaveBeenCalledOnce();
  });

  it('forwards errors to onError', () => {
    const source = new FakeEventSource();
    const onError = vi.fn();
    const onEvent = vi.fn();
    createSseStream<unknown>({
      url: '/v1/agent-runs/abc/events',
      factory: () => source as unknown as EventSource,
      onEvent,
      onError,
    });
    source.fail(new Event('error'));
    expect(onError).toHaveBeenCalledOnce();
  });

  it('catches JSON parse errors and forwards them to onError', () => {
    const source = new FakeEventSource();
    const onError = vi.fn();
    const onEvent = vi.fn();
    createSseStream<unknown>({
      url: '/v1/agent-runs/abc/events',
      factory: () => source as unknown as EventSource,
      onEvent,
      onError,
    });
    source.emit('not-json');
    expect(onEvent).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
  });
});
