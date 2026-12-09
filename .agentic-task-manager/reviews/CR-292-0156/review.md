+++
id = "01a23967-a6e0-7702-9976-6fabe3770156"
number = 292
title = "Charts in colour by default, with a shine and a shadow; palette and plain"
status = "approved"
tasks = ["CMD-538"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T00:57:03Z
updated = 2026-12-03T00:59:34Z
+++

Charts in colour by default (chart 0.2.0).

- `look.ts`, new: how a chart looks. Without `series`, the palette's first colour (Plot's own scheme, observable10's `#4269d0`, as a first series is); bars 30% apart (Plot's 0.1), a white shine over each bar from the top (the same bars again, `aria-hidden`), and a soft `drop-shadow` on bars, lines, dots and pie slices, as SVG attributes so a strict frame takes them.
- `palette`: a Plot scheme (`set2`, `tableau10`, …) for the series and slices, or one CSS colour for a chart without series; one colour with `series` fails with a message. `plain`: Plot's own flat look, one series in `currentColor`. Not `color`: a common param.
- A single area fades from its colour to the bottom under a line; histograms' bars apart; a box in the chart's colour unless plain. The heatmap keeps `ylgnbu`.
- Signature, README, demo ("Your own colours", "Plain"), `preview.png`, and the decision in docs/first-components.md.
- Tests: `look.test.ts`; each kind's default colour and shadow, the shine, `plain`, `palette` (`chart.test.ts`, `pie.test.ts`); the page test in Chrome and WebKit checks the colour, the shadow and the shine resolve in the strict frame.

Worth a look: the shine's strength (0.3 white at the top, gone by half the bar) and the 30% gap.
