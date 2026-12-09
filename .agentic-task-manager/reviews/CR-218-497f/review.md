+++
id = "01a22818-a470-71a7-a318-311b8b4c497f"
number = 218
title = "Release compmd 0.13"
status = "approved"
tasks = ["CMD-480"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T16:17:13Z
updated = 2026-11-29T16:20:03Z
+++

compmd 0.13.0, released 2026-11-29: the release that brings CMD-476's drawing (tables padded as render-markdown.nvim draws them, `concealsMarkdown`, container lines left to wrap) to the released `compmd-lsp`.

- `0.13.0` in every package's `package.json`, every crate's `Cargo.toml` with their dependencies on each other, the three lock files, and the Emacs mode's `compmd-ts-lsp-version` with its check.
- The READMEs' versions: `compmd-lsp`'s says what changed (only it changed since 0.12.0); every other package and crate says the release's version and nothing else changed. The spec is clean, so no revision was cut.
- `cargo make ci` green locally (318 s) and on `main`; tagged `v0.13.0` at `6321c4e`. The release workflow (run 46278907705) built and checked everything, published the crates once `crates-io` was approved, staged the npm packages (approved: `@compmd/lsp` 0.13.0 is `latest`), and made the GitHub release with the six binaries and `SHA256SUMS`.

`cargo make linux` failed one test in the local container, `browser::tests::the_setting_names_the_browser_or_the_systems_opens_the_page`: spawning `/no/such/browser` doesn't fail under x86-64 emulation on Apple silicon. GitHub's real Linux runners pass it (`main`'s CI and the release's build), so it was left as it is.
