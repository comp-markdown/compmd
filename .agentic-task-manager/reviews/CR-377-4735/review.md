+++
id = "01a24ffb-379b-76aa-8034-e23af5514735"
number = 377
title = "A frame whose content flips between two layouts keeps the larger"
status = "approved"
tasks = ["CMD-622"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T10:09:53Z
updated = 2026-12-07T10:11:52Z
+++

The image editor wireframe in the diagramming post flickered without end in Chrome: its frame flipped between 451 and 491 px every frame.

Chrome lays the wireframe's grid out a 64th of a pixel wider or narrower depending on the layout before (609.641 or 609.656 px), and its row of controls wraps right at that edge, so each measurement asked for the other height.

To check:
- `SizeReports` (size-reports.ts): a measurement prompted only by the frame's own layout, back to the size reported before the last, is a flip; the larger is kept until the content (the mutation observer) or the box's width changes.
- runtime.ts: the page's `box` width is compared to the 64th of a pixel (a scaled page's width wobbles below it, 860.96875 and 860.96887), and the settle step's report is not a change.
- The design's note in docs/sizing-components.md.

Checked on the post in Chrome: one change, then steady at 329.6 px; WebKit unchanged. The sandbox's tests and data-table's page tests pass.
