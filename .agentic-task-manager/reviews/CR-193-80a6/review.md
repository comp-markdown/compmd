+++
id = "01a21e4e-fa13-7242-ba66-d174571080a6"
number = 193
title = "cargo make release-placeholders"
status = "approved"
tasks = ["CMD-457"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T18:40:22Z
updated = 2026-11-27T19:07:17Z
+++

`cargo make release-placeholders <name>...`, which creates the implementation's new packages before the first release that publishes them, as `cargo make pack-placeholders` creates packs. Asked before `v0.12.0` (CMD-449), which waits on this.

## What to look at

- **`tools/packs/release-placeholders.ts`:**
  - an `@compmd/` package npm doesn't have gets a `0.0.0` published from a folder outside the repository, then its trusted publisher (`npm trust github`, `release.yml`, staging only), with the pause npm asks for between packages;
  - a `compmd` crate crates.io doesn't have gets a `0.0.0` published with `cargo publish`, using the author's `cargo login`, then the crates.io steps for its trusted publisher (owner, repository, `release.yml`, environment `crates-io`), which no command sets;
  - what a registry already has is left as it is; a name that is neither does nothing (exit 2); `--dry-run` says what it would run.
- **`tools/packs/crate-placeholder.ts`:** the crate's files (`Cargo.toml` at `0.0.0`, MIT, the repository; an empty `src/lib.rs`; a README pointing to the crate's folder; the licence), and whether crates.io has a crate, asked through its sparse index (`index.crates.io`), which needs no account or user agent.
- **`tools/packs/placeholder.ts`:** the placeholder's files take what they are of (the package, its folder, its keywords), so packs and the implementation share them; `trustArgs` takes the workflow, `release-packs.yml` by default.
- RELEASING.md (*A placeholder first*, the language server's packages) gives the command for 0.12.0's ten names; docs/releases.md (decision 9) names it.

## Checks

Unit tests with the steps stubbed, as the packs' command has them (`cargo make scripts`: 79 pass). A real dry run against the registries found `@compmd/render` and `compmd` there, and the seven npm packages and three crates of 0.12.0 not. `cargo make ci` green: 99.02% of lines, 4 min.
