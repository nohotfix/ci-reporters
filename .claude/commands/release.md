# /release `<package> <version>`

Publish one reporter to npm via the repo's real workflow
([`.github/workflows/release.yml`](../../.github/workflows/release.yml)). `$ARGUMENTS` =
`<package> <version>`, e.g. `/release @nohotfix/vitest-reporter 0.1.0`. See
[`docs/releasing.md`](../../docs/releasing.md) for the philosophy.

## Non-negotiables (encoded in the workflow)

- **Human-initiated** — you publish a GitHub Release (or run `workflow_dispatch`); nothing publishes
  on a plain push/merge.
- **OIDC trusted publishing + npm provenance** — `id-token: write` + `--provenance`; the npm
  package's Trusted Publisher must point at this repo + `release.yml`.
- **No stored `NPM_TOKEN`** — trust is OIDC; there is no long-lived npm secret.
- **No AI in the release path** — the publish is deterministic and human-triggered; agents prepare,
  they do not publish.
- **No committed `dist/`** — the bundle is built inside the workflow (`pnpm build`), never in git.

## Steps

1. **Preflight (local).**
   ```bash
   /contract-check     # the 056 mirror must be current — a drifted contract must not ship
   /verify             # pnpm install + turbo build typecheck lint test — must be green
   ```
2. **Bump the package** `<package>`: set `packages/<name>/package.json` `version` to `<version>` and
   add the `<version>` section to `packages/<name>/CHANGELOG.md` (move `unreleased` → the version;
   `0.x` until dogfooded against a live run, then `1.0.0`). Confirm `<package>` is in the
   `workflow_dispatch` `options:` list in `release.yml`.
3. **Commit** on a branch, open a PR, merge to `main` (per the repo's branch flow). If this is the
   package's **first** publish, the name must be claimed by hand first and its Trusted Publisher
   configured: see "First publish of a new package" in `docs/releasing.md`.
4. **Publish** — create a **GitHub Release** on `main` with the tag `<package>@<version>` (e.g.
   `@nohotfix/vitest-reporter@0.1.0`; any other tag fails), or run the **Release** workflow via
   `workflow_dispatch` and pick `<package>`. The workflow then, on `ubuntu-latest` with
   `id-token: write`:
   ```
   resolve the package; a tag/package.json version mismatch fails here
   corepack enable → setup-node@22 (registry npmjs, cache pnpm) → npm install -g npm@latest
   pnpm install --frozen-lockfile
   pnpm build          # bundle produced here, on the release commit
   pnpm typecheck
   pnpm test           # incl. the 056 contract test
   pnpm pack           # from the package directory
   refuse a tarball that depends on, or whose types import, @nohotfix/ci-core
   npm publish <tarball> --provenance --access public
   ```
5. **Verify** the package appears on npm with a provenance attestation. `@nohotfix/ci-core` is
   **bundled in, not published** — never publish it separately.

## Notes

- One package per release. Each reporter versions independently; `ci-core` changes ride along in
  whichever reporter you cut.
- `workflow_dispatch` has no default package — you always choose one. It publishes the version in
  that package's `package.json` at the ref you run it on.
</content>
