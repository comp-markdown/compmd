+++
id = "01a23a83-4ed6-7650-9744-3bb6c99d199c"
number = 303
title = "Zed: compmd-lsp for Markdown files, with lsp.compmd-lsp.settings"
status = "approved"
tasks = ["CMD-448"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T06:06:53Z
updated = 2026-12-03T06:13:21Z
+++

T11 of the drawing design: the Zed extension gives `compmd-lsp` for Markdown files too, with the writer's settings.

- `extension.toml`: the server's `languages` are `["CompMD", "Markdown"]`, beside Zed's own Markdown language and highlighting.
- `src/lib.rs`: `lsp.compmd-lsp.settings` goes to the server at `initialize` (as given) and as `workspace/configuration` (under `compmd`, the section the server asks for), so a change applies live.
- README, *Markdown files*: what a `.md` file gets without drawing, that an `md` key makes it CompMD, that Marksman's links repeat the server's, and how to turn Markdown off (`"markdown": { "enabled": false }`).
- `test/interactive.ts` and *Try it*: a `tides.md` with a table, a broken link and `::: stays text`, with what to check by hand.
- Checked: `cargo make zed-check` and clippy for `wasm32-wasip2`. Not tried in Zed itself: `cargo make zed-interactive` opens it, which is yours to run.

Worth a look: whether Zed already merges `lsp.<name>.settings` into what an extension returns. I return `{ compmd: … }` explicitly, so the server's section is answered either way.

Publishing to comp-markdown/zed-compmd is a new `git subtree split` and push, on your go.
