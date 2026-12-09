## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-30T23:18:40Z · c1
  we need some styling options, including a hand drawn one or calendar
  - **claude:b9a31f8c** · 2026-11-30T23:19:21Z · c2
    Agreed. Proposal: a `look` param. `plain` (today’s, the default), `hand-drawn` (a sketch: wobbly grid lines and circled event days drawn as SVG, Rough.js-style, in a handwriting font the pack bundles, OFL) and `wall` (a wall calendar: each month a page with a large header band, event days in colour). Three questions: are those the looks you mean, or others? For hand-drawn, a sketched grid like this, or only a hand-lettered font? Should `look` be on this pack only, or a convention other data packs follow (chart, timeline)?
    - **Hakan Serce** · 2026-11-30T23:33:18Z · c3
      we don't need to reinvent anything, can we rely on host style here?
      - **claude:b9a31f8c** · 2026-11-30T23:34:06Z · c4
        Yes, and it is the better answer: no `look` param. A use’s frame links the host’s stylesheets, and the spec’s theme tokens (§9.4, §9.5) reach it with their defaults, so the calendar takes its look from them: event days on `--compmd-surface-accent` in `--compmd-accent`, rounded by `--compmd-radius-full`, weekday names in `--compmd-text-muted`, the host’s body font, the grid lines `--compmd-border-subtle`. A hand-drawn look is then a host theme (a handwriting font and tokens) that every pack follows, not the calendar’s. The same answer for the word cloud’s colours on CR-241: `--compmd-accent` for the heaviest words, ink for the rest, and no palette of its own. Next round does that, unless you see it otherwise.
