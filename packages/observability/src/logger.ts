import pino, { type Logger, type LoggerOptions } from 'pino';

export type LogLevel = 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';

export interface LoggerConfig {
  service: string;
  level?: LogLevel;
  /** When true, emits pretty-printed logs (development only). */
  pretty?: boolean;
}

const isProd = (): boolean => process.env['NODE_ENV'] === 'production';

/**
 * Create a structured logger.
 *
 * @example
 *   const log = createLogger({ service: 'api' });
 *   log.info({ userId }, 'user authenticated');
 */
export function createLogger(config: LoggerConfig): Logger {
  const options: LoggerOptions = {
    name: config.service,
    level: config.level ?? (process.env['LOG_LEVEL'] as LogLevel) ?? 'info',
    base: {
      service: config.service,
      env: process.env['NODE_ENV'] ?? 'development',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level: (label) => ({ level: label }),
    },
  };

  if (!isProd() || config.pretty) {
    return pino({
      ...options,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:standard' },
      },
    });
  }

  return pino(options);
}

/** Generate a request ID suitable for log correlation. */
export function newRequestId(): string {
  // crypto.randomUUID is available in Node 20+ and modern browsers.
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
