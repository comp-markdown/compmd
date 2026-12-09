+++
id = "01a20bea-0355-757d-88ed-e921ff42f765"
number = 102
title = "Rebuilds on save, one at a time, failures logged"
status = "approved"
tasks = ["CMD-298"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T04:56:55Z
updated = 2026-11-24T16:55:31Z
+++

Closes audit B14 and B20: a rebuild on save runs one at a time, and a failed one is logged instead of ending the dev server.

- **`serialized(job, { wait, onError })` (`@compmd/vite`, `serial.ts`):** turns a job into a function to call on every save. Calls in a burst become one run, and two runs never overlap. A call made during a run starts one more run after it. A run that fails goes to `onError`, and the next call runs the job again. It is exported so that `compmd-pack dev` can use it as well.
- **`compmd-pack dev` (`dev.ts`):** the modules are rebuilt one after another inside one serialized job, not with `void build(...)` for each module at once. A build error, such as a syntax error, goes to Vite's logger. Saving, adding or removing a source rebuilds.
- **Vite plugin (`plugin.ts`):** `load()` calls are chained, so two never write the bundle at once; `writePacks` starts with `rm`. The watcher's reload is serialized and logs failures. It now handles `add` and `unlink` as well as `change`.
- **Tests:** `serial.test.ts` covers the two cases the task asks for. A burst of calls gives one run, a call made during a run gives one more run, and runs never overlap. A failing run, like a save with a syntax error, is logged, and the next call runs again. Running real Vite builds on the dev servers' watchers is not tested; that would need a dev server and timing.
- The first commit had a lint error (an `any` from the watcher's overloads). The second commit fixes it with typed handlers, and ci is green on the second commit.
