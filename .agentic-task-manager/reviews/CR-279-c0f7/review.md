+++
id = "01a235ca-153b-714c-b799-2e2b00c4c0f7"
number = 279
title = "What the index needs on npm: published"
status = "approved"
tasks = ["CMD-503"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T08:06:05Z
updated = 2026-12-02T08:06:18Z
+++

I4 of the pack index: what the index needs, published on npm.

- The packs' versions for I1 and I3 (category, demo, preview) were raised in `compmd-packs/versions.json` in CMD-503's commits (a85b0267, 7f199cb7, 9604227b, 5e800cc5; the range also holds other tasks' commits from between them).
- Published 2026-12-02: `@compmd/processor` and `@compmd/registry` at 0.15.0 (the tag `v0.15.0`, CMD-525), and the 16 packs at their versions: 11 at their next minor, 5 new at 0.1.0 (calendar, chart, data-table, weather, word-cloud, after their placeholders and trusted publishers). `cargo make release-packs --dry-run` says npm has every version; calendar's `latest` is 0.1.0.
- On the way: the first packs run failed on the calendar's print test (fixed in 583d868d, its tags moved to `main`), the second at the first new pack, which had no trusted publisher yet.

To check: a pack's page on npm shows its demo and picture, and the index (CMD-505) can read them.
