# Changelog

## Unreleased

- **Results are submitted even without a commit.** When none resolves from `GITHUB_SHA`,
  `CI_COMMIT_SHA`, `CIRCLE_SHA1` or `BUILDKITE_COMMIT` (and `NOHOTFIX_COMMIT` is unset), the
  reporter prints a one-line notice and submits the results without a commit; dry run works the
  same way. The server matches results to an open run by `ci_key`, environment and time, so the
  commit is attribution only.
- **New optional `NOHOTFIX_COMPONENT` / `component` option.** Names the component these tests
  belong to and is sent with the results as attribution. A value outside
  `^[A-Za-z0-9_.-]{1,100}$` is dropped with a warning; the run is not failed.
- With no commit, the idempotency key uses a nonce per submission: retries of one submission still
  deduplicate, and a later pipeline run is never mistaken for a retry.

## 0.1.0 (unreleased)

Initial release — increment 2 of NoHotfix CI reporters. Mirrors the shipped
`@nohotfix/playwright-reporter` over the shared, unchanged `@nohotfix/ci-core`.

- Report Vitest v3 results into NoHotfix by tagging a test with its `ci_key` via
  `nhf.tag(ctx, '<ci_key>')` (or the raw `ctx.task.meta.nhfKey` metadata path); untagged tests
  are omitted, so you can migrate test-by-test.
- Map Vitest states through the shared status policy: `passed → passed`, `failed → failed`,
  `skipped`/`todo` → `skipped`, and any non-terminal/unknown state → `broken` (never silently
  `passed`); retries resolve to the final attempt.
- Auto-resolve the commit (GitHub / GitLab / CircleCI / Buildkite, or `NOHOTFIX_COMMIT`); no
  `git` fallback.
- Resilient by default: unknown/archived `ci_key`, 5xx/network (retry then warn), and 429 never
  fail the build; only 401/403 (bad token) and 400 (malformed) fail clearly.
- Shard-safe content-addressed idempotency (`--shard=N/M` or `VITEST_SHARD_INDEX`, under the
  stable `vitest` reporter name); chunks submissions beyond the 2000-result cap.
- Per-test disposition to the console and the GitHub Actions step summary.
- Dry-run mode validates the credential (`GET /api/ci/ping`), prints the would-be payload, and
  submits nothing.
- Zero runtime dependencies (Node 20 built-in `fetch`/`crypto`); `vitest` is a peer (`>=3.0.0`),
  `@nohotfix/ci-core` is bundled in.

> Stays at `0.x` until dogfooded against a live NoHotfix run, then `1.0.0`.
