+++
id = "01a25189-4def-72d7-b1c6-143af7824d06"
number = 382
title = "The release's rest: weather's WebKit race, the index lists the music packs"
status = "approved"
tasks = ["CMD-626"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T17:24:42Z
updated = 2026-12-07T17:34:02Z
+++

The rest of the release, after CR-381:

- **weather's test page** (084a5936): the push's CI failed in WebKit, where the first hour's label read as empty: the test read the hours as soon as the list was there, before WebKit had laid out its text. It now waits until the first hour shows.
- **The index lists the three new packs** (8ffb712e): `compmd-index` points to its commit listing chord, chord-sheet and music-abc (pushed), and `compmd-packs/unreleased.json` is empty. `cargo make pack-versions` and the index's tests pass.

npm has chord, chord-sheet and music-abc 0.1.0, qr-code and data-table 0.2.0. Left: deprecating the three placeholders (`cargo make deprecate-placeholders`, the maintainer's code).
