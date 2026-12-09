+++
id = "01a22b36-f877-7062-b2a4-f85dabe676e6"
number = 232
title = "Shiki time limit off (fixed in 0.14)"
status = "approved"
tasks = ["CMD-265"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T06:49:12Z
updated = 2026-11-30T06:49:16Z
+++

CMD-265's change went in with 0.14, in `ff8cbc42` (CMD-484, its review CR-231 approved): Shiki's per-line time limit off, `tokenizeTimeLimit: 0` on both `codeToTokensWithThemes` calls in `npm-packages/sandbox/src/highlight/highlight.ts`, with a test in `highlight.test.ts` that both calls pass it. The highlight tests pass in `cargo make linux`.

The range is that one commit; it holds the rest of the 0.14 work too, already reviewed. The task's slow-first-line test is left out, as decided when planning Packs 2.
