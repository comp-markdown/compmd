## (the review) · round 2 · t1
- [x] **claude:b9a31f8c** · 2026-12-06T03:51:38Z · c1
  Round 2: CI found the sandbox’s test with a fit written without `sized`. `@compmd/pack/testing`’s `fit` now takes `sized` as optional (`TestFit`, false by default; `sized: true` gives the test box a `width: 100%`, as an author sizing it would), so packs’ own tests and the template need no change; the sandbox’s test, which compares the renderer’s fit itself, has `sized: false`. Every package lints clean.
