+++
id = "01a25745-f306-72ec-8d29-fbc534129406"
number = 405
title = "Sandbox: a frame off screen settles; every pack’s test page settles within 500 ms"
status = "approved"
tasks = ["CMD-647"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T20:08:51Z
updated = 2026-12-08T20:51:41Z
+++

Most packs' test pages never settled on their own: a frame off screen never got the animation frame its settling waited for, so `data-compmd-settled` came only after two 10 s caps. Now every pack's test page settles within 500 ms in Chrome and WebKit, with two stress pages.

## What to check

- **Settling never waits for an animation frame in a frame** ([settling.ts](npm-packages/sandbox/src/settling.ts)). Each pass ends with a layout done at once: every live zoom view's `measure()` ([live-zoom-views.ts](npm-packages/render/src/live-zoom-views.ts)), looping until a pass changes nothing. The host's page also waits for its next rendering step (`nextRendering`), where ResizeObserver callbacks run.
- **A frame's new size restarts the page's settling.** The use frame's placement calls `moved` ([use.ts](npm-packages/sandbox/src/use.ts), [host/runtime.ts](npm-packages/sandbox/src/host/runtime.ts)), and `box` is a counted message, so the parent waits for the frame's settled after its answer to a new width ([messages.ts](npm-packages/sandbox/src/protocol/messages.ts), [the protocol](docs/sandbox-protocol.md)). A browser test: [settled.test.ts](npm-packages/sandbox/test/settled.test.ts).
- **`cargo make pack-settle-times`** ([settle-times.ts](tools/packs/settle-times.ts)) times each pack's test page on a reload, in Chrome and WebKit, from the view's open to its last settle, recorded as it happens, against 500 ms. Not part of `ci`: timings depend on the machine. Mermaid's demo (1500 ms) and chart's (1000 ms) are stress pages; `test/two-diagrams.comp.md` and `test/three-charts.comp.md` stand in for them under the budget. CMD-648 makes such pages faster.
- **`servePack(pack, { document })`** in `@compmd/pack` serves a page other than the demo ([dev.ts](npm-packages/pack/src/dev.ts)).
- **music-abc's page test** waits for the page to settle before it clicks, and plays the scale, the shortest tune, checking the click left Play at once. A failure of it, or of the print test, now says where the button was and what was under it ([page.test.ts](compmd-packs/music-abc/test/page.test.ts)).

## Times (a reload, from the view's open)

Every page within 300 ms in WebKit and 250 ms in Chrome, but: mermaid's two diagrams 216 ms Chrome / 301 ms WebKit; its demo 553 / 1117 ms; chart's three charts 120 / 101 ms; its demo 233 / 568 ms.

`cargo make ci` is green (383 s).
