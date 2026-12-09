+++
id = "01a24f82-d63d-7397-951e-ac935d151e80"
number = 374
title = "A box's zoom starts fitted; a framed drawing keeps its own width"
status = "approved"
tasks = ["CMD-619"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T07:58:24Z
updated = 2026-12-07T08:23:25Z
+++

A box's zoom now starts fitted by default, and a framed drawing no longer keeps a box as wide as its column once was.

## The default (spec §9.2)
- `zoom`'s default is `fit`: what the box holds is scaled down to its width, never enlarged. `zoom=natural` starts it at its natural size, the box scrolling it.
- A changelog entry under Unreleased. The processor never writes `zoom`'s default, so its tree and the conformance cases are unchanged. The renderer's `control-params.test.ts` and browser tests cover it, as for `sized`.
- `docs/box-controls.md` decision 4, the Author's Guide (chapters 3, 17 and 24), and the render and sandbox READMEs (0.18.0) follow it. Chapter 17's example now shows `zoom=natural`.

## The bug on the diagramming post
- The zoom view measured the drawing's natural width as the largest scroll width in the inside, and the frame was part of that. The frame takes its box's width from the page's observer of the sizer.
- A frame starts with `requestAnimationFrame` callbacks and runs `ResizeObserver` callbacks after layout. So a measurement made just as the column narrowed still saw the frame at the old, wider width, and sized the inside to it. The sizer, and so the frame, then stayed that wide.
- On the post the boxes stayed 1250 px wide (likely the column's width before the CSS loaded), so Mermaid centred each SVG far to the right of a 652 px column.
- The fix: `@compmd/render` exports `NATURAL_WIDTH` and `NATURAL_HEIGHT` (`--compmd-natural-width`, `-height`). The view takes the size from an element that declares them and doesn't measure what that element holds. The sandbox's sizer already set these properties; it now imports the names from render.

## Checks
- render: 748 tests, and sandbox: 763 tests, in Chrome and WebKit. Both lint clean. The guides: 304 tests.
- The sandbox's new test narrows the column while the drawing changes. Without the fix it fails in both browsers (the box stays at 3200 px); with the fix it passes.
- On the post's dev server, the flowchart's inside is now 1000 px fitted to the 652 px column, starting at its left edge.
- `cargo make spec-check` asks for a spec revision (`cargo make spec-revision`), which is cut when releasing.
