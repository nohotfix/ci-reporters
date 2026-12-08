import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_API_URL, ReporterConfigError, resolveConfig } from '../config.js';

describe('resolveConfig', () => {
  it('reads token + environment from env vars', () => {
    const config = resolveConfig({
      NOHOTFIX_INGEST_TOKEN: 'nhf_abc',
      NOHOTFIX_ENVIRONMENT: 'production',
    });
    expect(config.token).toBe('nhf_abc');
    expect(config.environment).toBe('production');
    expect(config.apiUrl).toBe(DEFAULT_API_URL);
    expect(config.commitOverride).toBeNull();
    expect(config.component).toBeNull();
    expect(config.dryRun).toBe(false);
  });

  it('falls back to reporter options when env vars are absent', () => {
    const config = resolveConfig({}, { token: 'nhf_opt', environment: 'staging' });
    expect(config.token).toBe('nhf_opt');
    expect(config.environment).toBe('staging');
  });

  it('lets env vars win over options (FR-007)', () => {
    const config = resolveConfig(
      { NOHOTFIX_INGEST_TOKEN: 'nhf_env', NOHOTFIX_ENVIRONMENT: 'env-env' },
      { token: 'nhf_opt', environment: 'opt-env', apiUrl: 'https://opt.example' },
    );
    expect(config.token).toBe('nhf_env');
    expect(config.environment).toBe('env-env');
    // apiUrl had no env override, so the option is used.
    expect(config.apiUrl).toBe('https://opt.example');
  });

  it('strips a trailing slash from apiUrl', () => {
    const config = resolveConfig({
      NOHOTFIX_INGEST_TOKEN: 't',
      NOHOTFIX_ENVIRONMENT: 'e',
      NOHOTFIX_API_URL: 'https://self.hosted/',
    });
    expect(config.apiUrl).toBe('https://self.hosted');
  });

  it('carries the commit override from NOHOTFIX_COMMIT', () => {
    const config = resolveConfig({
      NOHOTFIX_INGEST_TOKEN: 't',
      NOHOTFIX_ENVIRONMENT: 'e',
      NOHOTFIX_COMMIT: 'deadbeef',
    });
    expect(config.commitOverride).toBe('deadbeef');
  });

  it.each(['1', 'true', 'TRUE', 'yes', 'on'])('parses NOHOTFIX_DRY_RUN=%s as truthy', (value) => {
    const config = resolveConfig({
      NOHOTFIX_INGEST_TOKEN: 't',
      NOHOTFIX_ENVIRONMENT: 'e',
      NOHOTFIX_DRY_RUN: value,
    });
    expect(config.dryRun).toBe(true);
  });

  it('treats a set-but-falsey NOHOTFIX_DRY_RUN as overriding the option to false', () => {
    const config = resolveConfig(
      { NOHOTFIX_INGEST_TOKEN: 't', NOHOTFIX_ENVIRONMENT: 'e', NOHOTFIX_DRY_RUN: 'false' },
      { dryRun: true },
    );
    expect(config.dryRun).toBe(false);
  });

  it('ignores whitespace-only env values', () => {
    expect(() =>
      resolveConfig({ NOHOTFIX_INGEST_TOKEN: '   ', NOHOTFIX_ENVIRONMENT: 'e' }),
    ).toThrow(ReporterConfigError);
  });

  it('throws a clear error when the token is missing', () => {
    expect(() => resolveConfig({ NOHOTFIX_ENVIRONMENT: 'e' })).toThrow(/token/);
  });

  it('throws a clear error when the environment is missing', () => {
    expect(() => resolveConfig({ NOHOTFIX_INGEST_TOKEN: 't' })).toThrow(/environment/);
  });

  it('names both missing values at once', () => {
    expect(() => resolveConfig({})).toThrow(/token.*environment/s);
  });
});

describe('resolveConfig — component (118)', () => {
  const base = { NOHOTFIX_INGEST_TOKEN: 't', NOHOTFIX_ENVIRONMENT: 'e' };

  it('reads NOHOTFIX_COMPONENT', () => {
    expect(resolveConfig({ ...base, NOHOTFIX_COMPONENT: 'quote-api' }).component).toBe('quote-api');
  });

  it('falls back to options.component', () => {
    expect(resolveConfig(base, { component: 'web_1.2' }).component).toBe('web_1.2');
  });

  it('lets NOHOTFIX_COMPONENT win over options.component', () => {
    expect(
      resolveConfig({ ...base, NOHOTFIX_COMPONENT: 'from-env' }, { component: 'from-opt' })
        .component,
    ).toBe('from-env');
  });

  it('drops a value outside the key pattern with a warning, and does not throw', () => {
    const warnings: string[] = [];
    const config = resolveConfig({ ...base, NOHOTFIX_COMPONENT: 'quote api' }, {}, (m) =>
      warnings.push(m),
    );
    expect(config.component).toBeNull();
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/quote api/);
    expect(warnings[0]).toMatch(/without a component/);
  });

  it('drops a value over 100 characters', () => {
    const warn = vi.fn();
    expect(
      resolveConfig({ ...base, NOHOTFIX_COMPONENT: 'a'.repeat(101) }, {}, warn).component,
    ).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('does not warn when no component is set', () => {
    const warn = vi.fn();
    resolveConfig(base, {}, warn);
    expect(warn).not.toHaveBeenCalled();
  });
});
