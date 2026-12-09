+++
id = "01a24a06-92c5-7603-a675-4eecfa5cd76c"
number = 348
title = "Controls on a box: the overlap in framed drawings, and tooltips"
status = "approved"
tasks = ["CMD-591"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T06:24:34Z
updated = 2026-12-06T06:29:43Z
+++

Your two findings from the mermaid demo, after CR-344.

## The overlapping diagrams in "A size"
**The cause:** with controls, the drawing sits on an inside layer within a scrolling view, and that layer took its height from what it held. In a sandbox frame, that is the drawing at its natural size (64px), not the box's `height=3rem` (48px). So the diagram was never fitted, and the view cut it off against the next box.

**The fix:**
- The inside layer takes the view's height, so the frame is the box's height again and the diagram fits as it did without controls.
- CSS `zoom` doesn't scale a percentage height, so while the view is zoomed, the layer gets its height at a zoom of 1 in pixels.
- Print goes back to the percentage height.

**The test:** `test/browser/box-controls-layout.test.ts` lays out the demo's three blocks, each with and without controls, in Chrome and WebKit, through a stand-in for a sandbox frame (`framed-drawing.ts`). It failed before the fix in both browsers.

## Tooltips
Each button has a short visible tooltip: "Zoom in", "Zoom out", "Fit to the box", "Pan by dragging", "Expand", and "Close" while expanded.
- It shows on hover and on keyboard focus. It sits beside the toolbar so it stays inside even a 3rem box.
- It is styled from the `--compmd-control-*` properties and never prints.
- Screen readers skip it and keep the button's full name, so the old `title` attribute is gone.
- Tested in `test/browser/box-control-tooltips.test.ts`.

## Checks
Lint is clean, and the agent ran all 720 tests, unit and browser, in Chrome and WebKit. It also checked the real demo in both browsers.

## Not settled
1. **Escape doesn't close a tooltip** while the pointer or focus stays on its button, which WCAG 1.4.13 asks for. Add it?
2. **A diagram wider than its column, in a box with a height of its own,** is fitted into its natural width rather than the column's. No demo has this case.
3. **Fit while expanded** never scales a drawing above 1, as the expand tests already expect.
