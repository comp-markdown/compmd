+++
id = "01a244a4-d1ed-7125-97c2-e130ef8b267c"
number = 320
title = "The implementation’s release runs on its own tags only"
status = "approved"
tasks = ["CMD-551"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T05:19:42Z
updated = 2026-12-05T05:21:24Z
+++

The implementation's release runs on its own tags only.

The tag `vscode-v0.1.1` also started `release.yml` (run 47481532457): its trigger `v*` matches it, it read the release as `scode-v0.1.1`, and failed at its first check, the packages' versions, before it built or published anything.

- `.github/workflows/release.yml`: tags `v[0-9]*`.
- `docs/releases.md` (*The release workflow*) and `RELEASING.md` (the `crates-io` environment's tag rule) say so.

For the maintainer, on GitHub: the `crates-io` environment's deployment rule is the tag `v*`; changing it to `v[0-9]*` keeps another release's tag from deploying to it.
