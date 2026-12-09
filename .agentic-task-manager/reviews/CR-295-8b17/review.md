+++
id = "01a23a47-f1c1-75e0-9676-ebdbc9e08b17"
number = 295
title = "The Zed extension: grammars, queries in Zed’s names, compmd-lsp checked by its sum"
status = "approved"
tasks = ["CMD-28"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T05:02:03Z
updated = 2026-12-03T05:38:12Z
+++

The Zed extension, `editors/zed/` (to be published from `comp-markdown/zed-compmd`, created and pushed on the maintainer's go).

- `extension.toml`: the three grammars of compmd-grammars at `v0.2.0` (`c2b6e2bf`, tree-sitter unchanged since), and the language server `compmd-lsp` for *CompMD*.
- `languages/`: *CompMD* (`comp.md`), *CompMD-Inline* (hidden) and *CEL*, each with highlights in Zed's capture names (Markdown's as Zed's own Markdown names them; CompMD's from `syntax/tokens.json`), injections with Zed's language names, and for CompMD brackets and an outline (headings, containers). Every query compiles against its grammar (`tree-sitter query`), and the highlights capture each CompMD span of a sample document as intended.
- `src/`: `compmd-lsp --stdio` from the `PATH`, else the latest release's binary for the platform, downloaded into the extension's folder and kept only when its SHA-256 is the release's `SHA256SUMS` line; older versions removed. `release.rs` holds the names and the sum lookup, unit-tested; `cargo build` and `clippy -D warnings` for `wasm32-wasip2` pass.
- Not checked: running it in Zed (a dev extension is installed from Zed's UI: *Install Dev Extension*, this folder). Zed takes a later highlight pattern over an earlier one, as its own queries assume; worth confirming there, with the definition's `component=card` name.
- The preview is the server's *Open preview* code action: Zed's extensions can't add commands.
