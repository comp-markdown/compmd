+++
id = "01a23a80-e698-76d4-bf56-48855830271d"
number = 302
title = "The blog’s watch tests wait for the watcher and the page’s stream"
status = "approved"
tasks = ["CMD-403"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T06:04:15Z
updated = 2026-12-03T06:13:56Z
+++

The blog's two watch tests now wait for what they need, not a fixed time. The watcher is unchanged: it never dropped a save; the tests gave up too early.

- `src/blog-watch.test.ts`:
  - **before each test** (`hearing()`): it saves a post until the watch tells a change, then waits until the changes stop, then forgets them. This replaces the 500 ms sleep, which assumed the system's file events had started by then. The saves are more than `TOGETHER` apart, or the settle timer would never fire.
  - **each test** waits up to 10 s for its change (`HEARD`), not the default 1 s. With `TOGETHER = 400`, that 1 s left 600 ms for the file events, which was the reported failure (`expected [] to deeply equal ['page']`).
- `test/reload.test.ts`: waits for the page's `/_cblo/reload` response, which comes once the server counts the stream, instead of a 500 ms sleep. Each save also has its own text, so the test holds when run again on the same blog: `--repeats` showed it failed its precondition otherwise.
- Checked: both files, 5 runs each, while `cargo make test` ran (which passed too); lint clean.

Worth a look: the watch tests take about 2 s more each now (the quiet wait before each), about 10 s in all.
