+++
id = "01a214ed-1f63-726d-a8c6-ca8bf6d5ffa4"
number = 153
title = "The language server’s release: binaries, @compmd/lsp, the crates and the GitHub release"
status = "approved"
tasks = ["CMD-32"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T22:56:54Z
updated = 2026-11-25T23:19:36Z
+++

The language server's release, built as [releases](docs/releases.md) decision 9 (CR-150) says.

## What to check

- **`release.yml`**: the `lsp` job, a matrix of six targets on their own runners (musl on Linux, with `musl-tools`; `x86_64-apple-darwin` cross-compiled on `macos-15`, so its `--version` isn't run), no `id-token` and no write permission, uploading `compmd-lsp-<version>-<target>`. `build` needs it, downloads the binaries, writes the platform packages (`npm-packages/lsp/src/write-platforms.ts`) and packs them with npm first, so they are staged before `@compmd/lsp`. The version check covers the three new crates. `github-release`, after `stage` and `crates`, on tags only: `contents: write` alone, no checkout, `SHA256SUMS` and `gh release create`, or `upload --clobber` on a run that failed halfway.
- **`@compmd/lsp`** (`npm-packages/lsp/`): a `bin` that runs the platform package's binary with the same arguments and stdio, or says how to install it where there is none. Its `package.json` has no optional dependencies: they would make `pnpm install` fetch versions npm doesn't have; the release writes them in its checkout.
- **Crates**: `compmd-project`, `compmd-components` and `compmd-lsp` publishable, after `compmd-host` in `publish-crates.sh` (its `--dry-run` packages all three).
- **`RELEASING.md`**: the table, the version list, the staging order, the checks, the crates' order and the placeholders.

## Not checked

The workflow can't run before a tag, and no workflow linter is installed here: a dry run on a branch (`gh workflow run release.yml`) is its first real check, and needs a push. Before the first release with it: the placeholders and trusted publishers of the seven npm packages and three crates (RELEASING.md).
