## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-30T23:19:00Z · c1
  need some coloring, styling options.
  - **claude:b9a31f8c** · 2026-11-30T23:19:34Z · c3
    Agreed. Proposal: `colors`: `ink` (today’s, the text colour by weight), `series` (each word a colour of the chart palette, the same tokens `chart` reads, so a cloud and a chart in one document match) and `accent` (the heaviest words in the theme’s accent, the rest in ink); `rotate` (`none`, today’s; `some`, about a third of the words upright; `any`); and the same `look` param proposed on CR-240, its `hand-drawn` look in the bundled handwriting font. Are those the options you have in mind, and should `look` and `colors` be a convention the data packs share?
  - **claude:b9a31f8c** · 2026-11-30T23:34:15Z · c5
    Following CR-240 c3 (rely on the host’s style): no `look` and no palette of the cloud’s own. Its colours come from the host’s theme tokens: the heaviest words in `--compmd-accent`, the rest in the text colour by weight, the host’s body font. Only `rotate` stays a param (c4), since that is the cloud’s layout, not its look.

## (the review) · round 1 · t2
- [x] **Hakan Serce** · 2026-11-30T23:19:25Z · c2
  I see all words written horizontally, some vertical variations would be better.
  - **claude:b9a31f8c** · 2026-11-30T23:19:42Z · c4
    Yes: that is the `rotate` param in my reply on c1. I would make `some` the default (about a third of the words upright, read bottom to top, the heaviest always level so the main word reads at a glance), with `none` and `any` (any angle in steps of 45°) as the other values. I will do it in the next round once the options in c3 are settled.

## (the review) · round 2 · t3
- [x] **Hakan Serce** · 2026-12-01T00:29:13Z · c6
  can you add examples where we override fonts
