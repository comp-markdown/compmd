+++
id = "01a24976-149b-741f-b110-45193e0b1e71"
number = 337
title = "A diagram wider than its column keeps its size; fit.sized"
status = "approved"
tasks = ["CMD-363"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T03:46:45Z
updated = 2026-12-06T04:20:53Z
+++

A drawing wider than its column keeps its natural size, and its box scrolls it, unless the author sized the box. As settled: `sized` added to `fit` (your go, 2026-12-05).

## What to check

- **Spec §7.4** (wording for review): `fit.sized` is whether the author sized the box, `true` when the invocation or the fence gives `width`, `height`, `aspect-ratio` or `fill`; a drawing with a natural size SHOULD keep it when larger than an unsized box, which scrolls it as `scroll` does; with `fit.sized` it fits as `fit.mode` says. Changelog entry under Unreleased: not breaking. No processor conformance case: the tree already holds the box's params, and telling `sized` is the renderer's (`fit.test.ts`).
- **The renderer** (`fit.ts`): `sized` from the box's params at any breakpoint; `fill=false`, `width=auto` and `aspect-ratio=none` size nothing. `sameFit` compares it, so a use whose size changes gets `update`.
- **`@compmd/pack`** (`fit.ts`): `naturalWidth` reads an SVG's `max-width` (Mermaid's) or `width` (Graphviz's, in points), or an image's own; `fitBox` sets `min-width` to it in an unsized box, so a drawing that fits is placed exactly as before (`width: 100%`), and one larger overflows. `draw`'s wrapper scrolls sideways (`overflow-x: auto`). A framed drawing scrolls inside its frame, until CMD-592 lets a frame be wider than its box.
- **Not here**: the zoom, pan and expand controls, which are CMD-590 to CMD-593 (approved design, CR-334), not a Mermaid param.
- `qr-code` and its kinds are sized by their signature fence (`width=12rem`), so they fit as before.
- Docs: `docs/writing-a-pack.md` decision 8, the pack's and the renderer's READMEs (0.17.0), the Developer's Guide chapters 13 and 14, the Author's Guide chapter 17, Graphviz's README.

## Tests

The renderer's `fit.test.ts` (sized by each param, at a breakpoint, not by `fill=false` or `auto`) and the existing tests given `sized: false` (608 pass); `@compmd/pack`'s `fit.test.ts`, `naturalWidth` and `min-width` (106 pass); Mermaid's page test in Chrome and WebKit with an eleven-step flowchart wider than its column: at its natural size, its box scrolling, a small diagram as before (10 pass). Graphviz's (17) and qr-code's (22) pass. `cargo make ci` running.
