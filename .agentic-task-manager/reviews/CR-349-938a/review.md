+++
id = "01a24a0c-0cb4-71dd-8056-d26d4a7a938a"
number = 349
title = "Controls on a box: Escape closes a tooltip"
status = "approved"
tasks = ["CMD-591"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T06:30:33Z
updated = 2026-12-06T06:31:09Z
+++

You asked for Escape to close a tooltip (WCAG 1.4.13). The commit also fixes the mermaid pack's test that CI caught.

## Escape and the tooltips
- **What Escape does:** it closes the tooltips showing, and nothing else gets that Escape. That works from a focused button, and while the pointer is over the toolbar, wherever focus is.
- **The order:** with a tooltip showing, the first Escape closes it, the next turns the hand tool off, and the one after that closes an expanded box.
- **A click** closes its button's tooltip too, as most tooltips do. Without that, clicking *Pan* left its tooltip showing under the pointer, and Escape closed the tooltip instead of turning the hand tool off.
- **Showing again:** a closed tooltip shows again once the pointer or focus leaves its button and comes back.
- **Tests:** three new browser tests, in Chrome and WebKit: Escape from focus, Escape while hovering, and the order in an expanded box.

## The mermaid pack's test
`compmd-packs/mermaid/test/page.test.ts` measured a wide diagram's scrolling inside its sandbox frame. With controls, the frame takes the diagram's natural width, and the box's view in the page scrolls it. The test now checks that view.

## Checks
- the renderer: lint is clean, and all 729 tests pass, in Chrome and WebKit;
- the mermaid pack: all 12 tests pass;
- the full CI run is going.
