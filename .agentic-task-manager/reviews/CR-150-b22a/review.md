+++
id = "01a2146e-a108-7411-8905-cd864e5eb22a"
number = 150
title = "The language server’s release: binaries, @compmd/lsp and the crates (proposed decision 9)"
status = "approved"
tasks = ["CMD-32"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T20:38:44Z
updated = 2026-11-25T22:39:44Z
+++

The language server's release, proposed as decision 9 of [releases](docs/releases.md), before any workflow changes: the workflow can only be tried on a tag, and it adds jobs with permissions (audit S25).

## To decide

- **Linux binaries on musl** (static, every distribution) rather than glibc; the cost is a slower allocator, which a language server hardly notices.
- **Bare binaries** on the GitHub release, named `compmd-lsp-<version>-<target>`, with `SHA256SUMS`, rather than archives: mason.nvim, Zed and Emacs then download one file and check its sum.
- **A job with `contents: write`** (`github-release`) that checks nothing out, as `stage` doesn't, to create the release.
- **The npm names**: `@compmd/lsp` and `@compmd/lsp-<os>-<cpu>` (Node's `process.platform` and `process.arch`), each needing a placeholder and a trusted publisher first: seven npm packages and three crates (`compmd-project`, `compmd-components`, `compmd-lsp`), the author's steps.
- **The order**: the binaries before `build`, which packs the platform packages; the crates after `compmd-host`; the GitHub release last.
