+++
id = "01a24598-796a-75a9-940b-c1487864dc3d"
number = 329
title = "Images fit their column by default"
status = "approved"
tasks = ["CMD-552"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T09:45:50Z
updated = 2026-12-05T20:31:28Z
+++

An image is never wider than its column: `:where(.compmd-page img) { max-inline-size: 100%; block-size: auto; }`, in the renderer's base rules, so every host and the editors' preview fit a large screenshot to the page, as the blog's theme already did.

## What to check

- **The rule** (`image-box.ts`, `IMAGE_RULES`, joined to the base rules in `styles.ts`): scoped to a page's images, at no specificity, so an image box's `:where(.compmd-image-box) img` (one element's specificity) and a host's own rules win. No cap on height, as settled.
- **`block-size: auto`** keeps an image's proportions when it shrinks; it also wins over an HTML image's `height` attribute, as Tailwind's and most resets' `height: auto` does, so a raw `<img width height>` keeps its ratio when narrowed.
- **The guide** (chapter 3): an image on its own fits its column; a box or `figure` with `height` for a tall one.

## Tests

`test/browser/images.test.ts`, in Chrome and WebKit: a 400×200 image in a 200px column is 200×100; a 100×50 one in a 600px column keeps its size; the image box's tests are unchanged and pass. The renderer's 603 tests pass, lint clean.
