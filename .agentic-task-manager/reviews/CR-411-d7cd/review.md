+++
id = "01a25842-96dd-740d-b0e9-baab430bd7cd"
number = 411
title = "embed-pdf: a PDF drawn a page at a time with pdf.js"
status = "approved"
tasks = ["CMD-629"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-09T00:44:48Z
updated = 2026-12-09T09:25:55Z
+++

A new pack, `@comp-markdown/embed-pdf` 0.1.0, on the file params' model (`docs/component-files.md`): `src` is a `file` with `accept: [application/pdf, .pdf]`, read with `arrayBuffer()` into pdf.js 6.5 in the strict frame, and a `page` param (default 1).

**Decided in the task (to check):**
- **A page at a time**, with Previous and Next and "Page n of m"; a one-page PDF has no bar. On paper, the page shown, without the bar: the design's gap *Print of a large PDF* left this to the pack, and drawing every page before printing would make printing a long PDF slow.
- **No worker:** the frame's policy has `worker-src 'none'`, so the pack sets `globalThis.pdfjsWorker` to pdf.js's parser module, which pdf.js then runs in the page (its "fake worker"). `useWasm: false` (no wasm files to fetch: `connect-src` is none) and the system fonts for fonts a PDF doesn't embed. The demo PDF's text draws in both browsers.
- **Size:** 1.6 MB minified, 490 KB gzipped, nearly all pdf.js. Recorded in the README.

**To check in the code:** `PageCanvas` in `src/embed-pdf.ts`: pdf.js draws one page on a canvas at a time, so a new page cancels the drawing one, and a page whose data comes after a later page was asked for isn't drawn (fast clicks).

**Tests:** 9 unit tests with pdf.js stood in for (happy-dom has no canvas); 10 page tests in Chrome and WebKit (ink on the first page's canvas, Next and Previous, `page=2`, the missing PDF's link and W133, print without the bar). Lint and `cargo make pack-versions` pass. The demo PDF (`files/programme.pdf`, two pages) is written by hand, with its index of offsets checked.

Named in `compmd-packs/unreleased.json` and the workspace; its release joins CMD-651.
