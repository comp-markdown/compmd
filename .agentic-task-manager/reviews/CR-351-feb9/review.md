+++
id = "01a24a49-676b-7421-864d-28280624feb9"
number = 351
title = "Controls on a box: figure, the host styles and the guides"
status = "approved"
tasks = ["CMD-593"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T07:37:34Z
updated = 2026-12-06T08:06:10Z
+++

The rest of the box-controls design: figure's controls, the host styles' look, and the guides.

## What it does
- **figure 0.4.0** (a1d86a2): its fence asks for `controls`, so every figure has zoom and expand; `controls=false` on a use takes them away. A test checks both.
- **Host styles** (decision 6): each style but `unstyled` sets `--compmd-control-background`, `--compmd-control-color` and `--compmd-control-border` in its own idiom, by `light-dark()`, on `:root, .host-body` (a frame and host mode's shadow root). `unstyled` keeps the renderer's fallbacks.
- **Author's Guide:** chapter 17 has a section, "Zoom and expand" (the buttons, the keys, Escape's order, the names screen readers hear, printing, `controls=false|zoom|expand`, `zoom=fit`, W131); chapter 3 has any box's `controls` and `zoom`, a fence asking for every use, W130; chapter 24 lists both.
- **Developer's Guide,** chapter 7: the three properties and their defaults.

## Checks
- devtools lint, its 145 tests and build; the preview's 20 browser tests, in Chrome and WebKit, with a new one checking the toolbar takes each style's colours.
- The guides' 304 tests, the website's 222.
- `cargo make site` fails on its page-size budget: `/blog/first-packs/` is 110.1 KB gzipped, over 110 KB. This change adds nothing to that page; it grew with the renderer's controls (CMD-591). A question for you, apart from this review.

## To check
- Each style's colours are my choice: the design says only that each style gives the controls its look.
- The guides' wording, chapter 17's new section above all.
