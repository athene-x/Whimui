# WhimUI versions and releases

The only release is the core package, versioned by Changesets:

| Release | Version source | Distribution |
| --- | --- | --- |
| `@athene-x/whimui` | `packages/core/package.json` | npm (`registry.npmjs.org`), public, `athene-x` org; TypeScript source, no build |

The `@whimui` shadcn registry (and its `@whimui/registry` version workspace) was retired after
0.3.0: UI primitives come from Athene-X UI and apps copy the glue from `apps/starter`.
`playground`, `starter` and `demo` are private applications; do not select them for releases.

## Choosing a bump

After `1.0.0`, use patch for compatible fixes, minor for compatible additions, and major for
breaking public APIs. During `0.x`, our convention is patch for compatible fixes/additions and
minor for breaking changes. Include migration instructions for breaking changes. Promote to
`1.0.0` when the public API is stable enough for consumers to rely on.

## Record and prepare changes

```bash
pnpm changeset
pnpm release:status
```

Select `@athene-x/whimui`, then enter the bump and a useful change summary. Commit the
generated `.changeset/*.md` with the implementation. For example:

```md
---
'@athene-x/whimui': patch
---

Correct list page handling.
```

When ready to release:

```bash
pnpm release:version
pnpm check
```

This consumes pending changesets, updates versions/changelogs, and refreshes the lockfile.
Review and commit the resulting changes before publishing. No commit or publish happens
automatically.

## Publish

Core publishes publicly to npm under the `athene-x` organization (`publishConfig` sets the
npmjs registry and `access: public`). The repository has no `.npmrc`; `@athene-x` resolves
from the default npm registry, so consumers install without a token.

Publish from CI by running **Publish core to npm** manually on the commit that contains the
versioned `main`. It runs checks, publishes the core version with `npm publish` if npm does not
have it yet, and pushes the `@athene-x/whimui@<version>` tag. Authentication uses npm
Trusted Publishing (OIDC): no npm token exists in the repository or its secrets. The package's
trusted publisher on npmjs.com (package Settings → Trusted Publisher → GitHub Actions) names
organization `athene-x`, repository `Whimui` and workflow `publish.yml`; renaming the workflow
file breaks publishing until that setting is updated. Provenance is not generated because the
repository is private.

A trusted publisher can only be added to a package that already exists, so the very first
version was published locally by an org member with 2FA:

```bash
npm login
pnpm release:publish     # prompts for the 2FA one-time password
git push --follow-tags
```

Use the same commands to publish locally if CI is unavailable.

Check what will be shipped first with `npm pack --dry-run` in `packages/core` (only `src`,
`README.md`, `LICENSE`). npm only allows unpublishing within 72 hours, so treat every
published version as permanent.

Changesets publishes the non-private core package and creates package release tags. Private
application versions are not automatically tagged.

Consumers need no `.npmrc` entry or token for core. Apps that installed from GitHub Packages
must remove their `@athene-x:registry=https://npm.pkg.github.com` line.

## Prepare artifacts in GitHub Actions

Run **Prepare release artifacts** manually on the commit containing the intended version. It
runs checks and produces the core `.tgz`. It does not bump versions, publish, push tags, or deploy.

References: [Changesets version/publish](https://changesets.dev/guide/versioning-and-publishing),
[private versioned projects](https://changesets.dev/guide/beyond-npm),
[SemVer](https://semver.org/).
