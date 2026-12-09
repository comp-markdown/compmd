+++
id = "01a25011-9b55-73df-8ed5-c5f508a5fb2f"
number = 380
title = "mermaid's test page: a wide diagram starts fitted"
status = "approved"
tasks = ["CMD-625"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T10:34:20Z
updated = 2026-12-07T10:37:37Z
+++

`cargo make ci` failed in mermaid's test page after CMD-619 made `fit` the default for `zoom`. The other packs that showed as failed (word-cloud, wireframe, create-pack) were only stopped by pnpm after this failure.

What changed, in `compmd-packs/mermaid/test/page.test.ts`:
- **The wide diagram's first test** now checks the default. Inside its frame the diagram is drawn at its natural width, wider than the box. The box's view starts it fitted: the frame is shown no wider than the box, with nothing to scroll.
- **The zoom test:** zoomed in once from fit, the view can scroll only a quarter of its width (about 265 px). The wheel had already scrolled it, so the hand tool's 150 px drag ran into the end. The drag now starts from the view's left edge.

The demo stays as it is, so it shows the default. All 18 tests pass in Chrome and WebKit.
