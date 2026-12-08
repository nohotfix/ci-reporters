/**
 * Commit resolution (FR-005 / D5).
 *
 * Priority: an explicit override first, then recognized CI-provider variables. If none
 * resolve, the commit is `null` and the source is `none`. The reporter prints a notice and
 * still submits: the server matches results to an open run by ci_key, environment and time,
 * so the commit is attribution only and a missing one is fine. The reporter does not fall
 * back to `git rev-parse HEAD`, which is wrong in detached or shallow CI checkouts.
 */

/** Recognized CI-provider commit env vars, in priority order (covers the Tier-1 providers). */
export const COMMIT_ENV_VARS = [
  'GITHUB_SHA', // GitHub Actions
  'CI_COMMIT_SHA', // GitLab CI
  'CIRCLE_SHA1', // CircleCI
  'BUILDKITE_COMMIT', // Buildkite
] as const;

export interface CommitResolution {
  /** The resolved commit SHA, or null when nothing recognized was found. */
  commit: string | null;
  /** Where it came from: `override`, one of {@link COMMIT_ENV_VARS}, or `none`. */
  source: 'override' | (typeof COMMIT_ENV_VARS)[number] | 'none';
}

export function resolveCommit(env: NodeJS.ProcessEnv, override?: string | null): CommitResolution {
  if (override && override.trim() !== '') {
    return { commit: override.trim(), source: 'override' };
  }
  for (const name of COMMIT_ENV_VARS) {
    const value = env[name];
    if (value && value.trim() !== '') {
      return { commit: value.trim(), source: name };
    }
  }
  return { commit: null, source: 'none' };
}

/** The notice printed when no commit resolves (FR-005). Submission still goes ahead. */
export function unresolvedCommitMessage(): string {
  const vars = COMMIT_ENV_VARS.slice(0, -1).join(', ') + ' or ' + COMMIT_ENV_VARS.at(-1);
  return (
    `NoHotfix reporter: no commit could be resolved from ${vars}; ` +
    'results are reported without one. Set NOHOTFIX_COMMIT to record it.'
  );
}
