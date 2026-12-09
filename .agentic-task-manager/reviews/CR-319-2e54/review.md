+++
id = "01a24496-fb6c-775e-93ce-fa6cd5bf2e54"
number = 319
title = "Release 0.16.1 and the VS Code extension 0.1.1"
status = "approved"
tasks = ["CMD-550"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T05:04:35Z
updated = 2026-12-05T05:06:20Z
+++

Release 0.16.1, and the VS Code extension 0.1.1.

- `v0.16.1` (2dada36): every package and crate at 0.16.1, the lock files with them, and the language server's READMEs say what changed: an empty heading's symbol (CMD-549). Only `compmd-lsp` changed since 0.16.0; the spec stays at draft 27.
- `vscode-v0.1.1` (ce6e1e7): the extension at 0.1.1, with `compmdLsp` 0.16.1.

Checks: `cargo make ci` passed locally (6 min 47 s) and on GitHub's Linux runner; `cargo make linux` failed in the container from its resources only (crashed browsers, SIGKILL), as at 0.16.0, so GitHub's CI was the Linux check, by the maintainer's decision.

Published: npm and crates.io at 0.16.1 (approved by the maintainer), the six binaries and `SHA256SUMS` on the GitHub release; the extension's six packages on the VS Code Marketplace (`vsce --oidc`) and on Open VSX by its trusted publishing, the first publish by the workflow. Once Open VSX lists 0.1.1, the maintainer deletes `OVSX_TOKEN` and revokes the token.
