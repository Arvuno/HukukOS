import type { Logger } from 'pino';

export interface ErrorTrackingContext {
  requestId?: string;
  service?: string;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

export interface ErrorTracker {
  readonly adapter: 'noop' | 'placeholder';
  readonly enabled: boolean;
  captureException(error: unknown, context?: ErrorTrackingContext): void;
}

class NoopErrorTracker implements ErrorTracker {
  readonly adapter = 'noop' as const;
  readonly enabled = false;

  captureException(): void {}
}

class PlaceholderErrorTracker implements ErrorTracker {
  readonly adapter = 'placeholder' as const;
  readonly enabled = true;

  constructor(
    private readonly log: Logger,
    private readonly service: string,
  ) {}

  captureException(error: unknown, context: ErrorTrackingContext = {}): void {
    this.log.warn(
      {
        err: error,
        requestId: context.requestId,
        service: context.service ?? this.service,
        tags: context.tags,
        extra: context.extra,
      },
      'error tracking adapter placeholder invoked',
    );
  }
}

export function createErrorTracker(config: {
  adapter?: 'noop' | 'placeholder';
  dsn?: string;
  service: string;
  log: Logger;
}): ErrorTracker {
  if (config.adapter === 'placeholder' && config.dsn) {
    return new PlaceholderErrorTracker(config.log, config.service);
  }

  return new NoopErrorTracker();
}
