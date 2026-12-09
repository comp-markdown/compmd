+++
id = "01a224cc-f61a-708c-812b-98ea5bdabdbf"
number = 212
title = "Release compmd 0.12"
status = "approved"
tasks = ["CMD-449"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T00:55:41Z
updated = 2026-11-29T00:56:58Z
+++

compmd 0.12.0 is released: the npm packages, the crates and the GitHub release with the language server's six binaries (run 46205712880).

The release task's own commits:
- 8a7d4c6: `SPEC_VERSION` and the READMEs at `1.0-draft.22`, which the release workflow checks against the spec's header.
- ff2ba55: the sandbox's test registry proxy reads the name decoded, as a proxy does, so WebKit on Linux, which sends `%2f`, gets `@kit/drawn` too.
- e675936: both Tauri lockfiles with `regex`, which `compmd` gained in CMD-469; the release's Tauri check builds with `--locked`.

The range also holds CMD-472 (a grid's areas, CR-209), reviewed on its own. The tag moved three times before anything was published: to e675936 for the lockfiles, to 759c452 for CMD-473 (CR-210), and to 1c687b3 for CMD-474 (CR-211).

Checked after the run: `cargo search` lists the nine crates at their versions, `pnpm view` gives 0.12.0 for `@compmd/render`, `@compmd/lsp` and `@compmd/lsp-linux-x64`, the GitHub release has the six binaries and `SHA256SUMS`, and the Linux x64 `lsp` build no longer says the server has no preview.
