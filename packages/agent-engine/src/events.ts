/**
 * Event emitter for UI streaming.
 *
 * The agent engine emits structured events throughout a run so that the
 * web/app layer can render progress, surface intermediate results, and
 * pause for user input. Events are delivered synchronously to subscribers
 * in registration order.
 *
 * Two API styles are supported:
 *
 *  1. **Callback subscription** — `subscribe(handler)` returns an
 *     unsubscribe function.
 *
 *  2. **Async iteration** — `events()` returns an `AsyncIterable` that
 *     yields events until the run completes.
 *
 * The emitter is fan-out safe: many subscribers can be attached.
 */
import type { AgentRun, AgentStep, RunStatus } from './run.js';

// ---------- Event types ----------

export type AgentEngineEvent =
  | { type: 'run:created'; at: string; run: Pick<AgentRun, 'id' | 'matterId' | 'persona' | 'workflow'> }
  | { type: 'run:status'; at: string; runId: string; status: RunStatus }
  | { type: 'step:started'; at: string; runId: string; step: AgentStep }
  | { type: 'step:progress'; at: string; runId: string; stepId: string; message: string; percent?: number }
  | { type: 'step:completed'; at: string; runId: string; step: AgentStep }
  | { type: 'step:failed'; at: string; runId: string; stepId: string; error: string }
  | { type: 'warning'; at: string; runId: string; message: string }
  | { type: 'error'; at: string; runId: string; message: string }
  | { type: 'token'; at: string; runId: string; stepId: string; delta: string }
  | { type: 'run:finished'; at: string; run: AgentRun };

export type AgentEngineEventHandler = (e: AgentEngineEvent) => void;

// ---------- Emitter ----------

export class AgentEventEmitter {
  private readonly handlers = new Set<AgentEngineEventHandler>();
  private closed = false;

  /** Register a callback. Returns an unsubscribe function. */
  subscribe(handler: AgentEngineEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  /** Return an async iterator that yields events until the run is finished. */
  events(): AsyncIterable<AgentEngineEvent> {
    const self = this;
    return {
      [Symbol.asyncIterator](): AsyncIterator<AgentEngineEvent> {
        const iter = (async function* () {
          const queue: AgentEngineEvent[] = [];
          let resolveNext: (() => void) | null = null;
          let done = false;

          const unsubscribe = self.subscribe((e) => {
            queue.push(e);
            const r = resolveNext;
            resolveNext = null;
            r?.();
            if (e.type === 'run:finished') done = true;
          });

          try {
            while (true) {
              if (queue.length > 0) {
                const e = queue.shift()!;
                yield e;
                if (done) return;
                continue;
              }
              if (done) return;
              await new Promise<void>((resolve) => {
                resolveNext = resolve;
              });
            }
          } finally {
            unsubscribe();
          }
        })();
        return iter;
      },
    };
  }

  /** Emit an event to all subscribers. */
  emit(event: AgentEngineEvent): void {
    if (this.closed) return;
    for (const h of this.handlers) {
      try {
        h(event);
      } catch (err) {
        // A bad subscriber must not break the engine. Log and continue.
        // eslint-disable-next-line no-console
        console.error('[AgentEventEmitter] subscriber threw', err);
      }
    }
  }

  /** Mark the emitter closed; no further events are delivered. */
  close(): void {
    this.closed = true;
    this.handlers.clear();
  }

  /** Whether the emitter has been closed. */
  isClosed(): boolean {
    return this.closed;
  }
}
