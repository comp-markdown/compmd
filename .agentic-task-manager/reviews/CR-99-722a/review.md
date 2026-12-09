+++
id = "01a20bd1-f50f-7403-8cb5-68e84b59722a"
number = 99
title = "Smaller renderer fixes from the audit"
status = "approved"
tasks = ["CMD-291"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T04:30:38Z
updated = 2026-11-24T16:54:18Z
+++

The smaller renderer findings of the audit, one test each.

- **B10 (`highlight-queue.ts`):** each block's tokens race a timeout, `HIGHLIGHT_TIMEOUT_MS` (10 s; `highlightCode` takes another, for the test). A highlighter that never answers keeps that block's text, tokens that come later are dropped, and the queue goes on to the next block. Test: a hanging block doesn't stop the next from being asked for (a 50 ms timeout, real timers; fake timers stalled the document's shared queue for the tests after).
- **B11, fallbacks (`component-views.ts`):** a `ComponentView` keeps the latest render's `pass`, which a fallback shown later renders with. Test: a container that fails on its second render shows its input at that render's value (`south`); the old code shows the first one's (`north`).
- **B11, footnotes (`blocks.ts`, `markdown-views.ts`, `example-view.ts`):** a `Blocks` takes the start of its footnotes' ids, carried in the `Pass` as `ids`. The page keeps `compmd-fn-N`, and an example uses `compmd-example-N-fn-M`. Test: a page and its example, each with a footnote, have four different ids, and the example's reference links to its own note.
- **S5 hardening (`styles.ts`):** `safe` also refuses quotes, backticks, `/*`, `url(` and unbalanced parentheses. The box's own declarations never hold them: font families are `var(…)`. Test: each is dropped, and a gradient with nested `rgb(…)` still passes.
- **R4 (`both.ts`):** `plainCode` and `showBoth` (`render=both`'s code, then the output's tag) are used by both the code renderer's view and the example view. Two lines where two statements had been joined are split. Test: `both.test.ts`.
