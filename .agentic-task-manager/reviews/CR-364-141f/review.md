+++
id = "01a24f15-24fb-74b0-acae-d48c92bc141f"
number = 364
title = "CI fails when the VS Code extension's language server isn't the current one"
status = "approved"
tasks = ["CMD-612"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T05:58:35Z
updated = 2026-12-07T05:59:03Z
+++

The VS Code extension can't be left on an older language server again. 0.1.1 shipped `compmd-lsp` 0.16.1 through 0.17.0, so graphviz and jq didn't draw in its preview (fixed by CMD-611, 0.1.2).

- `tools/editor-versions/vscode-server.ts` (new), `cargo make editor-versions`, now in `ci`: fails when `editors/vscode/package.json`'s `compmdLsp` isn't `crates/lsp/Cargo.toml`'s version. The message names both and what to do.
- So the release's version commit moves the pin and the extension's own version too. The extension's tag follows once the GitHub release has the binaries, since `release-vscode.yml` downloads them.
- RELEASING.md:
  - the extension in the table of what is released;
  - the pin in *1. Prepare*'s version commit;
  - a section *The VS Code extension* with its three steps.
- docs/releases.md, decision 11: the rule, and why.
- `tools/packs/tsconfig.json` type-checks the new folder; `cargo make scripts` runs its tests.
- **Tests:** the same version passes; an older one fails with the message; a missing version fails. `cargo make scripts` passes (105 tests), and so does `editor-versions` on the repository (0.17.0 against 0.17.0).
