+++
id = "01a22d4f-ec35-76f5-8b39-757d84c1dd2e"
number = 233
title = "Component: chart"
status = "approved"
tasks = ["CMD-321"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T16:35:42Z
updated = 2026-11-30T18:21:42Z
+++

`@comp-markdown/chart` 0.1.0, in `compmd-packs/chart/`, scaffolded with `npm create @compmd/pack` (CMD-9's command) and brought in line with the other packs. `chart` is a leaf over data rows, strict: every `type` of the design (`bar`, `line`, `area`, `scatter` with `size` for bubbles, `histogram`, `heatmap`, `box`) drawn by Observable Plot 0.6.19, `pie` and `donut` by d3-shape with Plot's categorical colours and legend.

- **The series param is `series`, not `color`** (your decision today): `color` is a common param (spec §9.2), which the build refused (F013). `docs/first-components.md` says so in decision 7, and its example and table use `series`.
- **It fills its box:** a plain `mount` with `fillBox` and a `ResizeObserver`, Plot drawing at the box's size, as the sizing design asks for a chart. The signature fence gives the box `height=20rem`, so a use with no size is the column's width and 20rem tall.
- **Plot's `<style>` elements** are taken out of the drawing before it is inserted, and their CSS adopted with `DrawingSheet`, which `@compmd/pack/component` now exports (one line, and a paragraph in its README): a strict frame refuses them in place.
- **Categories keep the data's order** (Jan, Feb, Mar), on bars, heatmaps, boxes, and text along lines and areas.
- **A missing field** fails with the param a kind needs (`A bar chart needs \`y\` …`): the host reports it, the reader sees the fallback.
- **The label is the accessible name** (`role="img"`), `description` its `aria-description`; text in the box's colour and font, so it follows the scheme.
- **Tests:** 27 unit tests (happy-dom; the heatmap's ramp legend needs a canvas, so it is drawn there without it), and the demo in Chrome and WebKit: every example draws, labelled, nothing refused by the policy; 20rem by default, a use's height kept, the column's width; a bar per row and the legend in order; the colour following light and dark; printing as drawn.

To check: the default height (20rem, as the design's examples use; its decision 4 mentions `{aspect-ratio=16/9}` as what a chart pack might give instead), and the demo (`pnpm --dir compmd-packs/chart dev`). Before its first release, the pack needs its npm placeholder (`cargo make pack-placeholders @comp-markdown/chart`). `@compmd/pack`'s `DrawingSheet` export goes out with its next release; its README's versions list doesn't name one yet.
