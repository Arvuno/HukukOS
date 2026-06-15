import { describe, it, expect } from 'vitest';
import { buildMcpServerConfig, loadMcpServerEnv, redactConfig } from '../src/config.js';

describe('MCP server config', () => {
  it('parses a minimal valid env', () => {
    const cfg = buildMcpServerConfig({
      HUKUKOS_API_URL: 'http://localhost:8132',
      HUKUKOS_MCP_TOKEN: 'hkmcp_testtoken1234567890',
    });
    expect(cfg.apiUrl).toBe('http://localhost:8132');
    expect(cfg.token).toBe('hkmcp_testtoken1234567890');
    expect(cfg.ratePerMinute).toBe(120);
    expect(cfg.httpTimeoutMs).toBe(30_000);
    expect(cfg.devMode).toBe(false);
  });

  it('rejects a too-short token', () => {
    expect(() =>
      buildMcpServerConfig({
        HUKUKOS_API_URL: 'http://localhost:8132',
        HUKUKOS_MCP_TOKEN: 'short',
      }),
    ).toThrow();
  });

  it('trims a trailing slash from the API URL', () => {
    const cfg = buildMcpServerConfig({
      HUKUKOS_API_URL: 'http://localhost:8132/',
      HUKUKOS_MCP_TOKEN: 'hkmcp_testtoken1234567890',
    });
    expect(cfg.apiUrl).toBe('http://localhost:8132');
  });

  it('parses dev mode booleans', () => {
    const a = buildMcpServerConfig({ HUKUKOS_API_URL: 'http://x', HUKUKOS_MCP_TOKEN: 'hkmcp_abcdefgh', HUKUKOS_MCP_DEV: 'true' });
    expect(a.devMode).toBe(true);
    const b = buildMcpServerConfig({ HUKUKOS_API_URL: 'http://x', HUKUKOS_MCP_TOKEN: 'hkmcp_abcdefgh', HUKUKOS_MCP_DEV: 'false' });
    expect(b.devMode).toBe(false);
  });

  it('redacts secrets in log output', () => {
    const cfg = buildMcpServerConfig({
      HUKUKOS_API_URL: 'http://localhost:8132',
      HUKUKOS_MCP_TOKEN: 'hkmcp_supersecrettoken',
    });
    const redacted = redactConfig(cfg);
    expect(redacted.token).not.toBe('hkmcp_supersecrettoken');
    expect(String(redacted.token)).toContain('…(redacted)');
  });

  it('parses LOG_LEVEL', () => {
    const cfg = buildMcpServerConfig({
      HUKUKOS_API_URL: 'http://x',
      HUKUKOS_MCP_TOKEN: 'hkmcp_abcdefgh',
      LOG_LEVEL: 'debug',
    });
    expect(cfg.logLevel).toBe('debug');
  });

  it('coerces rate and timeout to numbers', () => {
    const cfg = buildMcpServerConfig({
      HUKUKOS_API_URL: 'http://x',
      HUKUKOS_MCP_TOKEN: 'hkmcp_abcdefgh',
      HUKUKOS_MCP_RATE_PER_MIN: '60',
      HUKUKOS_MCP_HTTP_TIMEOUT_MS: '5000',
    });
    expect(cfg.ratePerMinute).toBe(60);
    expect(cfg.httpTimeoutMs).toBe(5000);
  });

  it('loadMcpServerEnv reads from process.env when no overrides', () => {
    const original = process.env['HUKUKOS_API_URL'];
    process.env['HUKUKOS_API_URL'] = 'http://env-test:1234';
    try {
      const env = loadMcpServerEnv();
      expect(env.HUKUKOS_API_URL).toBe('http://env-test:1234');
    } finally {
      if (original === undefined) {
        delete process.env['HUKUKOS_API_URL'];
      } else {
        process.env['HUKUKOS_API_URL'] = original;
      }
    }
  });
});
