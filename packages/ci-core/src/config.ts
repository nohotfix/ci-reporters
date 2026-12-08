import type { ReporterConfig, ReporterOptions } from './types.js';

/** Thrown when required configuration (token, environment) is missing. */
export class ReporterConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReporterConfigError';
  }
}

export const DEFAULT_API_URL = 'https://api.nohotfix.com';

/** The server's component-key format (`COMPONENT_KEY_PATTERN` in the nohotfix.com shared schemas). */
export const COMPONENT_KEY_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  return undefined;
}

function isTruthy(value: string): boolean {
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

/**
 * Resolve reporter configuration from environment variables and reporter options.
 *
 * Environment variables ALWAYS take priority over options (FR-007). A missing required
 * value (token, environment) throws `ReporterConfigError` before any test work is wasted
 * (FR-006/FR-007). The CI-provider commit chain is resolved separately by `resolveCommit`.
 * An invalid optional component is dropped and reported through `warn`; it never throws.
 */
export function resolveConfig(
  env: NodeJS.ProcessEnv,
  options: ReporterOptions = {},
  warn: (message: string) => void = () => {},
): ReporterConfig {
  const token = firstNonEmpty(env.NOHOTFIX_INGEST_TOKEN, options.token);
  const environment = firstNonEmpty(env.NOHOTFIX_ENVIRONMENT, options.environment);
  const apiUrl = firstNonEmpty(env.NOHOTFIX_API_URL, options.apiUrl) ?? DEFAULT_API_URL;
  const commitOverride = firstNonEmpty(env.NOHOTFIX_COMMIT, options.commit) ?? null;
  const component = resolveComponent(
    firstNonEmpty(env.NOHOTFIX_COMPONENT, options.component),
    warn,
  );

  // dryRun: an explicitly-set env var wins (even when it parses to false); else the option.
  const dryRun =
    env.NOHOTFIX_DRY_RUN !== undefined ? isTruthy(env.NOHOTFIX_DRY_RUN) : (options.dryRun ?? false);

  const missing: string[] = [];
  if (!token) missing.push('token (set NOHOTFIX_INGEST_TOKEN or the `token` option)');
  if (!environment) {
    missing.push('environment (set NOHOTFIX_ENVIRONMENT or the `environment` option)');
  }
  if (missing.length > 0) {
    throw new ReporterConfigError(
      `NoHotfix reporter is misconfigured — missing ${missing.join(' and ')}.`,
    );
  }

  return {
    token: token as string,
    environment: environment as string,
    apiUrl: apiUrl.replace(/\/+$/, ''),
    commitOverride,
    component,
    dryRun,
  };
}

/**
 * The component is optional attribution. A value outside the server's key format would make
 * the server reject the whole batch, so it is dropped with a warning instead: the results are
 * still reported, just without a component, and the run is never failed for it.
 */
function resolveComponent(
  value: string | undefined,
  warn: (message: string) => void,
): string | null {
  if (value === undefined) return null;
  if (COMPONENT_KEY_PATTERN.test(value)) return value;
  warn(
    `NoHotfix reporter: ignoring component "${value}" — use 1–100 letters, digits, ".", "_" or "-". ` +
      'Results are reported without a component.',
  );
  return null;
}
