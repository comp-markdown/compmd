+++
id = "01a24a59-676f-7140-b1b6-cef25671abb2"
number = 352
title = "A framed drawing zoomed and panned from outside its frame"
status = "approved"
tasks = ["CMD-592"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T07:55:02Z
updated = 2026-12-06T08:05:55Z
+++

A diagram drawn in a sandbox frame now zooms, pans and expands under the box controls (decision 4).

## What was already there
- The frame's `size` message already sends the drawing's natural width (protocol v6, CMD-363), so a frame can be wider than its box. The protocol doesn't change.
- The hand tool's layer already covered a frame; expanding never moved the box, so the frame never reloaded; a wheel over the frame already scrolled the view. Only tests were missing.

## What was broken, and the fix
- **The zoom reached the frame's document.** CSS `zoom` on the inside zoomed the frame's document too: in Chrome its pixel ratio changed and it got resize events; in WebKit its viewport narrowed and the diagram was laid out again, narrower. The renderer now puts the scale on the inside as `--compmd-view-scale`; the frame cancels the `zoom` with it and is scaled by `transform` from its top left corner.
- **Each measure flickered the frame.** The controls narrow the inside for a moment to measure it, and a frame sized by percentages followed. The frame now takes its pixel size from the page's observer of its sizer (`frame-placement.ts`), with percentages as the fallback and on paper.
- `docs/box-controls.md` decision 4 says both.

## Tests (Chrome and WebKit)
- `npm-packages/sandbox/test/box-controls.test.ts`: zoom and Fit scale the frame with no resize inside it; expand and close don't reload it; the hand layer is over it; print gives the box's size.
- The Mermaid pack's page test, on the real wide diagram: zoom, wheel scrolling, panning by dragging 150 px, expand and Escape, and the frame's document not reloaded.
- sandbox (742), render (743), mermaid (14 + 4) and devtools (145) pass; lint is clean.

## To decide
1. Every use frame now takes its size from the observer, not only those under controls; the sizing tests pass.
2. A frame inside two zoomed boxes cancels only the inner scale. Rare; left.
3. **On paper a wide framed diagram is clipped to the column**, as before this change; decision 9's "fitted to the page's column" isn't met for framed drawings. A follow-up task, if you agree.
4. Expanding still makes the frame taller (the window's height), which is the box's real size, not the zoom.
