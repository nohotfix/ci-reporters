# Releasing & publishing philosophy

The workflow is [`.github/workflows/release.yml`](../.github/workflows/release.yml). Read that
file — this doc explains the *why*; the [`/release`](../.claude/commands/release.md) command is
the step-by-step runbook.

## Five non-negotiables

1. **Human-initiated.** A release only happens when a maintainer publishes a GitHub Release (or
   manually runs the workflow via `workflow_dispatch`). Nothing publishes on a plain push/merge.
2. **OIDC trusted publishing + npm provenance.** The job runs with `id-token: write` and publishes
   with `--provenance`; npm mints the package's provenance attestation from the GitHub OIDC token.
   Configure the npm package's **Trusted Publisher** to this repo + workflow first.
3. **No stored `NPM_TOKEN`.** There is no long-lived npm secret anywhere. Trust comes from OIDC, so
   there is no token to leak or rotate.
4. **No AI in the release path.** The publish workflow is deterministic and human-triggered; no
   agent runs during a release. Agents help you *prepare* a release (bump versions, write the
   changelog, run `/contract-check`) but never *perform* the publish.
5. **No committed build artifact.** `dist/` is git-ignored. The bundle is **built on the release
   commit** inside the workflow (`pnpm build`) and published from there — never checked in.

## What the workflow does (mirror)

```
on: release published (tag `<package>@<version>`)  |  workflow_dispatch (choose the package)
permissions: contents: read, id-token: write          # OIDC + provenance
resolve the package (from the tag, or the input); a tag whose version differs from
  package.json fails here, before anything is built
corepack enable → setup-node@22 (registry npmjs, cache pnpm) → npm install -g npm@latest
pnpm install --frozen-lockfile
pnpm build            # tsup: the bundle is produced HERE, on the release commit
pnpm typecheck
pnpm test             # incl. the 056 contract test — a drifted contract blocks the release
pnpm pack             # from the package directory; rewrites workspace: specifiers
refuse the tarball if its manifest depends on, or its .d.ts imports, @nohotfix/ci-core
npm publish <tarball> --provenance --access public
```

- **Why `npm publish`, not `pnpm publish`.** Trusted publishing (the OIDC exchange) needs npm
  ≥ 11.5.1. Node 20 ships npm 10, hence Node 22 plus an npm upgrade, and npm doing the publish.
  `pnpm pack` still makes the tarball, because it rewrites `workspace:` specifiers.
- **`ci-core` is bundled, not published.** Only the customer-facing reporter is published: tsup
  `noExternal` folds `ci-core`'s code into the bundle and `dts.resolve` folds in its types. That is
  why `ci-core` is a **devDependency** of every reporter, never a dependency: a runtime dependency
  on it would make every install fail with a 404, since it does not exist on npm. The workflow
  checks this on the packed tarball before publishing.
- **A GitHub Release must be tagged `<package>@<version>`**, e.g. `@nohotfix/vitest-reporter@0.1.0`;
  any other tag fails the run. The `workflow_dispatch` **package choice list** is the release matrix.
  When you add a reporter, add its package to that `options:` list (the `/new-reporter` scaffold
  does this).
- Versioning: each reporter versions independently. Stay on `0.x` until dogfooded against a live
  run, then `1.0.0` (see each package's CHANGELOG).

## First publish of a new package (one-time, by hand)

npm only lets you configure a Trusted Publisher on a package that already exists, so the very
first version of each package cannot come from this workflow. Once per package:

1. A maintainer in the `nohotfix` npm org (two-factor login on) claims the name from their own
   machine with a placeholder: set the package's `version` to `0.0.0` locally (do not commit it),
   `pnpm build`, then from the package directory `pnpm pack` and
   `npm publish <tarball> --access public`. No provenance: that only comes from CI.
2. On npmjs.com → the package → **Settings → Trusted publishing**, add GitHub Actions:
   organization `nohotfix`, repository `ci-reporters`, workflow `release.yml`, no environment.
3. In the same settings, set publishing access to **require two-factor authentication and
   disallow tokens**.
4. `npm deprecate <package>@0.0.0 "Placeholder that claimed the name; use the latest version."`
5. Release the real version through the workflow as usual. It will carry provenance.

## Per-package, independent

Because each reporter is its own npm package with its own version and CHANGELOG, a release targets
**one package + one version** (`/release <package> <version>`). Bump the package's `version` and
`CHANGELOG.md`, tag it, publish that one package. `ci-core`'s bundled-in changes ride along in
whichever reporter you cut.
</content>
