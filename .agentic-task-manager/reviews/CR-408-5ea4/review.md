+++
id = "01a25807-501d-744f-9158-560db55b5ea4"
number = 408
title = "Release: the VS Code extension 0.1.3"
status = "approved"
tasks = ["CMD-643"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T23:40:03Z
updated = 2026-12-08T23:40:08Z
+++

The VS Code extension 0.1.3 is released, with CompMD 0.18.0's language server (its completion of file params' paths). The task made no commit: the extension's version and `compmdLsp` came in 0.18.0's version commit. The range is the commit `vscode-v0.1.3` tags, d7b981f.

- `release-vscode.yml` (run 48187314322) built the six packages from the 0.18.0 GitHub release's binaries, then, after the environments' approval, published them.
- The Marketplace and Open VSX list 0.1.3 for all six platforms (the Marketplace after its verification).
