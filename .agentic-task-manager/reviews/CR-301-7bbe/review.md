+++
id = "01a23a7c-e789-7548-bb04-76859e5a7bbe"
number = 301
title = "The JavaScript engine’s WebKit tokens: Shiki’s time limit, tested"
status = "approved"
tasks = ["CMD-261"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T05:59:53Z
updated = 2026-12-03T06:09:33Z
+++

The cause has been found, and the fix was already in. This adds the test the task asks for.

- **Cause:** Shiki's per-line time limit (500 ms by default). In WebKit, the JavaScript engine's first compile of TypeScript's regexes takes longer than that. Shiki then stops tokenizing the line and gives the rest of it the last token's scope. It does this separately in each theme: the light theme is tokenized first and pays the compile, so only it is cut. That gives exactly the task's symptoms: `(url)).status; ` as one token, and `return`, `await` and `number` with a light colour that disagrees with the dark one.
- **Confirmed:** with `tokenizeTimeLimit` left at Shiki's default, the new assertion fails in WebKit with exactly those tokens, and passes in Chrome. With `tokenizeTimeLimit: 0` it passes in both, 10 runs of 10. That setting has been in `highlight.ts` since 0.14 (ff8cbc42), so the bug is already gone.
- **The test:** `test/highlight-policy.test.ts` now checks that a page refusing WebAssembly (the JavaScript engine) gets the same tokens as a page allowing it (Oniguruma in WebKit). In Chrome both are the JavaScript engine.
- The spike's README records the finding where it said "not looked into".

Nothing to report upstream: it's Shiki's documented time limit, not an engine bug.
