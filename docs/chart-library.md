# The `chart` pack's library: charton or Observable Plot

**Status: approved (2026-12-13), built in the pack's 0.3.0.** CMD-664, from CMD-IN-21: whether the `chart` pack should draw with
[charton](https://github.com/wangjiawen2013/charton), a Rust chart library, in place of
[Observable Plot](https://observablehq.com/plot/), and what fixes the heatmap on
[the conformance traceability page](../conformance/traceability.comp.md).

## Decisions

1. **The pack keeps Observable Plot for now.** charton was tried (below): it draws a heatmap well, but today it would
   make the pack larger, show fewer labels, and move under the pack faster than a pack's version can follow. Switching
   is looked at again once charton reaches 1.0.
2. **The heatmap is fixed with Plot**, in a new minor version of the pack (0.3.0), with no param removed or changed.
   Its x labels were cut because a chart with a legend is a figure, the legend above an SVG as tall as the box, and
   the figure's default margins pushed it further down: the figure now has no margin, and a chart that reaches out of
   its box is drawn again to fit it, shorter by the legend, its left margin as wide as its y labels. Then:
   - **Its x labels are whole.** The bottom margin grows with the longest x category, as the left margin already does
     for y (`src/margins.ts`). Labels too wide for their column are turned 45°, with the margin sized to the turned
     text (Plot's `tickRotate` and `marginBottom`).
   - **A few cases stand out from none.** A heatmap's colour scale gains `scale`: `linear` (the default, as today) or
     `log`. `log` is Plot's symlog scale, which takes 0. A cell whose value is 0 is drawn in the background's colour,
     so an empty cell reads as empty rather than as the scale's palest colour.
3. **The traceability page uses that version**, with `scale=log`. `traceability.rs` writes the param, and
   `cargo make traceability` and the coverage test run as today.
4. **charton's chart set comes to the pack on Plot and d3** (decided in CR-478), after 1.0, in CMD-712: the spike's
   gallery of 49 charts, drawn with Plot's marks (a few with d3 and code of the pack's own: a 1D density, violins,
   quasirandom jitter), as more `type` values and params, not a spec block, so the pack stays near its size.

## The gaps, up front

- **charton thins category labels.** On a 15-area by 40-section heatmap, charton drew 4 of the 15 area names and every
  other section: it drops labels that don't fit rather than turning them. A heatmap's categories are its data, so a
  dropped label is a cell the reader can't name. Its theme can turn x labels (`with_x_tick_label_angle`), but the pack
  would have to choose the angle itself, as it would with Plot.
- **charton has no symlog scale, and its log scale refuses 0.** Its `LogScale` needs a strictly positive domain
  (`src/scale/log.rs`). The traceability heatmap's counts start at 0, so the log scale can't draw it, and nothing gives
  0 a colour of its own.
- **The pack's size.** A release WebAssembly build of charton drawing one heatmap is 540 KB (189 KB gzipped), with
  `opt-level = "z"`, LTO and a stripped binary, before the other chart types and the JavaScript that would load it. The
  pack's whole module today, Plot with every chart type, is 317 KB (102 KB gzipped).
- **Its maturity.** charton is at 0.9.3 (2026-12-12): 0.8.0 came out on 2026-10-03 and 0.9.0 on 2026-10-24, each with
  breaking changes in its changelog. One maintainer, about 460 stars. Its README says AI helped write its code, tests
  and docs, with a person reviewing. Plot, maintained by Observable, is at 0.6.19 in the pack.
- **The documents written for `chart` today.** A switch would keep the params, but every chart would look different
  (fonts, margins, palettes, ticks). That needs a new major version of the pack, and the pictures in its demo and in
  the pack index taken again.

## What charton is

From its README, its docs (docs.rs, 0.9.3) and its source, read and built on 2026-12-13:

- **What it draws.** A grammar of graphics, as Altair's: `chart!(x, y)?.mark_point()?.encode((alt::x("x"),
  alt::y("y")))?`, with layers (`a.and(b)`), facets and concatenation. Its marks are points, lines, bars, areas, rects
  (heatmaps), box plots, violins, densities, contours, pies, donuts and roses, and recipes built on them: histograms,
  beeswarms, ridgelines, dumbbells, lollipops, waterfalls, candlesticks, bump charts and maps. That is all of `chart`'s
  nine types, and many it doesn't have.
- **What it outputs.** SVG by default, written in Rust with no other program. PNG, PDF, a GPU renderer (wgpu) and a
  terminal renderer are optional features. The SVG gives its elements role classes and ids.
- **Its data.** Plain vectors, or `Dataset` columns. Polars and Arrow are optional, so a pack would turn its rows into
  columns.
- **Its licence.** Apache-2.0, as the pack's.
- **In a browser.** Its default features build for `wasm32-unknown-unknown` as they are: its only dependencies are
  `time`, `serde`, `serde_json` and `schemars`. The pack would draw offline in a strict frame, as it does with Plot.

## How it was tried

A probe crate (not kept) drew one heatmap with charton 0.9.3 from its source:

- built for `wasm32-unknown-unknown` in release, for its size;
- built natively, writing the SVG of 15 conformance areas by 40 sections, looked at in Chrome. No label was cut off
  under the SVG's edge, but it named only 4 of the 15 areas and every other section.

## Fixing the heatmap with Plot

Plot has what the heatmap needs already:

- `marginBottom`, and `x: { tickRotate: -45 }`, for long x labels, sized as `marginsOf` sizes the left margin today;
- `color: { type: "symlog" }`, a log-like scale that takes 0, and a mark that leaves out cells whose value is 0, so the
  background shows through them.

Each is a change to `src/plot-options.ts` and `src/margins.ts`, tested as the pack's other options are, in Chrome and
WebKit and in print.
