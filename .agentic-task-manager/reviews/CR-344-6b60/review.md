+++
id = "01a249ce-1b0a-7513-87bf-0b0016c66b60"
number = 344
title = "Controls on a box: the renderer"
status = "approved"
tasks = ["CMD-591"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T05:22:53Z
updated = 2026-12-06T05:54:10Z
+++

The renderer draws a box's controls, as [the design](docs/box-controls.md)'s decisions 4 to 9 say: the toolbar, zoom, the hand tool, expand and print. Lint is clean and 704 tests pass, the browser tests in Chrome and WebKit among them. Frames (the sandbox) are CMD-592.

## To confirm first: `target` with controls

A component owns its `target`: it replaces the children with its fallback, and a pack's drawing scrolls itself. So a box with controls is built as:

- the outer box, which keeps its params;
- a view, which scrolls;
- the inside, which is the component's `target`;
- the toolbar, beside the view.

The spec already treats `target` as "the box's inside" for a sandbox (§7.4), but §7.4 also says the processor applies the common params to `target`. With controls, they apply to the outer box. `ComponentHandle` gains `target`; `element` is still the outer box. Is this right, or should the spec say so?

## Choices the design didn't settle

1. **Height while zooming.** A box with no `height` grows taller as the reader zooms in. Should it stay at its starting height instead?
2. **The inside's width** is `max(natural, view width / zoom)`. That is the design's formula at a zoom of 1, and it stops a drawing that fits from scrolling when zoomed in.
3. **Expanded, Fit** fits the window's width and height, up to 4 times. *Zoom out* goes no lower while expanded.
4. **Button names.**
   - A rendered block's come from its `alt`, and a leaf's from its fallback text.
   - A container, a `box` and an image box use "the drawing"; an image's alt isn't used.
   - The names are read when the box is built.
5. **Expanded background.** It is the canvas colour, over the box's own `background`. The box's size, inset, margin, `aspect-ratio` and `rotate` are overridden while it is expanded.
6. **The arrow keys** pan the view by 40px, since WebKit doesn't scroll a focused view by itself. At the view's edge they scroll the page.
7. **Escape.** With the hand tool on in an expanded box, the first Escape turns the hand off and the second closes the box.
8. **Printing an expanded box.** It leaves the top layer before the print and goes back after.
9. **A `box` with controls.** Its placed blocks zoom with it, and a `stretch-link`'s overlay covers the inside, not the whole box.
10. **The hidden toolbar** uses `opacity: 0`, so Tab still reaches it.
11. **An input component** ignores `controls`.

## What to check

- **The controls:**
  - `control-params.ts`, reading the params;
  - `zoom-view.ts`, the scale, natural width and fit;
  - `hand-tool.ts`;
  - `window-overlay.ts` and `focus-trap.ts`, for expand;
  - `control-toolbar.ts` and `control-icons.ts`;
  - `drawing-viewer.ts`, which puts them together;
  - `control-rules.ts`, the CSS, with its tokens and print rules.
- **The renderer's views:**
  - `component.ts`, which builds the structure;
  - `component-views.ts`: a `box`'s blocks on the inside, and `render=both`'s controls on the drawing;
  - `render.ts`: the shape includes the controls, so an edit that adds or removes them rebuilds the view.
- **The browser tests:** `test/browser/box-controls.test.ts` and `box-expand.test.ts`.
