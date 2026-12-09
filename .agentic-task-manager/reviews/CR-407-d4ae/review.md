+++
id = "01a257ee-ea77-724e-bac8-4ea6a9fcd4ae"
number = 407
title = "Release: jq, chord, chord-sheet, music-abc, guitar-tab 0.1.1"
status = "approved"
tasks = ["CMD-641"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T23:13:25Z
updated = 2026-12-08T23:13:54Z
+++

chord, chord-sheet, guitar-tab, jq and music-abc 0.1.1 are on npm: `release-packs` tagged them at ac86658 after its check against CompMD 0.18.0 passed, the workflow staged them, and they were approved.

The one commit here moves `compmd-index` to d4399a5, pushed first: the index lists no pack version without a picture, and its build fails while a listed pack has none. Every listed pack has one now.
