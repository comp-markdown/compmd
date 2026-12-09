+++
id = "01a256da-5647-7642-9ca2-a098ea8b96ba"
number = 404
title = "mermaid page test: zoom checked by width and ratio"
status = "approved"
tasks = ["CMD-644"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T18:11:19Z
updated = 2026-12-08T18:12:23Z
+++

The fix this task asks for, counting only a resize that changes the frame's `innerWidth` or `devicePixelRatio`, came in with CMD-645 (b735a2d2, lines 156–166 of mermaid's page test). No other pack's page test listens for `resize` or checks that a frame was told nothing, so there is nothing to change elsewhere.

This commit only re-indents the two `try` blocks CMD-645 left flat (the zoom test and the print test). The code is unchanged.

Checked: `pnpm --dir compmd-packs/mermaid test` passes in Chrome and WebKit (18 tests, 10 s), and lint is clean. `cargo make linux` isn't run here: Linux is checked on CI, and in CMD-642's full `cargo make linux`.
