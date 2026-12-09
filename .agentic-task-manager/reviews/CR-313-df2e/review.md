+++
id = "01a2403e-6a5c-7181-9916-9ae832c7df2e"
number = 313
title = "Publish the VS Code extension, and its release workflow"
status = "approved"
tasks = ["CMD-543"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-04T08:49:22Z
updated = 2026-12-04T08:50:45Z
+++

Publishing the VS Code extension (`comp-markdown.compmd`).

- `comp-markdown/vscode-compmd` holds `editors/vscode/`'s history, split out.
- The extension's manifest gets an icon (128 px, from the avatar), absolute README links, a whitelist `.vscodeignore`, and `compmdLsp`: the `compmd-lsp` release each version ships.
- `.github/workflows/release-vscode.yml`:
  - a tag `vscode-v<version>` builds, checks and packages the six platform packages, the binaries checked against the release's `SHA256SUMS`;
  - it publishes to the Marketplace, by trusted publishing, and to Open VSX, with a token, each behind its environment's approval;
  - run by hand, it is a dry run (run 47300611105 passed).
- `docs/releases.md` decision 11 and the README's *Publishing* section describe it.

Version 0.1.0 was uploaded to the Marketplace by hand and is live. The Open VSX upload hasn't appeared yet.

To check: the workflow's split between the build, which has no token, and the publishing jobs, which run nothing of the repository's; the version check; the README.
