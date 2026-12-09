+++
id = "01a24cca-c516-759c-a763-dc041aa9fff5"
number = 355
title = "A wide framed drawing fitted to the column on paper"
status = "approved"
tasks = ["CMD-602"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T19:18:06Z
updated = 2026-12-06T19:44:05Z
+++

On paper a framed drawing wider than its box now prints whole, fitted to the box's width, however it was zoomed (docs/box-controls.md, decision 9). Before, the frame was the column's width and the diagram was cut off inside it (the Mermaid demo's wide diagram: 2088 px in a 1058 px frame).

**How:** CSS alone, since no script runs while the browser lays the page out for print.
- `sizer.ts`: on paper the sizer is a size container, its intrinsic width the natural width (`contain-intrinsic-inline-size`), so a box whose width comes from its content keeps it. `--compmd-paper-scale` is `min(1, 100cqi / natural width)`, a token until the frame uses it, so `100cqi` is the sizer's width. The invisible block takes the scaled height, so the box does. The sizer takes the natural size through `takeNaturalSize`, which sets the block and the custom properties together.
- `frame-placement.ts`: the frame's `transform` and size use the paper scale where there is one, else the view's; its `zoom` still cancels the inside's alone (1 on paper). A paper rule in an adopted sheet gives the frame `calc(100% / scale)`, replacing the script's switch on a print media change, which a real print may lay out before.
- A browser that can't divide a length by a length (typed arithmetic) skips the rules (`@supports`) and prints as before.
- `adoptRules` moved from `basics/` to `src/adopt-rules.ts`: the sizer uses it too.

**Tests:** the Mermaid pack's page test prints the wide diagram in Chrome and WebKit, zoomed in first or not: the frame is the column's width, its document as wide as the diagram, the box as tall as the scaled frame, and the screen's zoom comes back. Every pack's tests and the sandbox's 742 pass.

To check: the rules apply to every framed use, with controls or without; a framed drawing wider than a box without controls now prints fitted too.
