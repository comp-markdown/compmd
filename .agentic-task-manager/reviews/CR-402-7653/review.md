+++
id = "01a254a2-eb9c-7727-a229-3a5fd1b07653"
number = 402
title = "Tests within the time budget, builds once beforehand, CI load under the cores"
status = "approved"
tasks = ["CMD-645"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T07:51:33Z
updated = 2026-12-08T07:51:37Z
+++

Tests within the time budget (each under vitest's 5 s, no timeout raised, polls of 4 s at most), deterministic, and CI's load under the cores.

What to check:

- **Pack page tests:** one page per browser, loaded in `beforeAll` with a plain wait loop; each test that changes the page (scheme, print, window size, host style, searches) puts it back in `finally` and polls until it is.
- **Builds once beforehand:** the website's playground and Components page, create-pack's packs, the preview's and the Vite example's sites are built by each project's `globalSetup`, in a Node process of its own (vitest's module runner lacks `import.meta.resolve`); the test files serve the result.
- **The website's dev server:** started once by its setup, which prints the three PDFs first; the PDF tests check the saved files.
- **Load:** `cargo make ci` tests one package at a time; packages whose test files each open their own browsers (website, vite, blog, create-pack, mermaid) run their files one at a time. Vitest's browser mode (sandbox, render, registry) stays parallel: its files share one browser and mostly wait.
- **Coverage:** one instrumented build (`cargo llvm-cov show-env`) runs the tests and the doctests; the separate doctest build is gone. The build folder is set inside the script, so it doesn't leak into the tasks after it.
- `docs/code/playwright.md` and `docs/ci.md` say all of it.

The last two changes (browser mode back to parallel, coverage without the duplicate doctest run and the leaking folder) were checked by `cargo make coverage` and `cargo make wasm` alone, not by a whole `cargo make ci` run; GitHub's CI is the check of the whole.
