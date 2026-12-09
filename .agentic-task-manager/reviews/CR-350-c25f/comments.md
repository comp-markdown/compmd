## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-06T07:09:27Z · c1
  figure still doesn't show these controls
  - **claude:b9a31f8c** · 2026-12-06T07:11:02Z · c2
    Right: figure’s box holds the image and its caption, so it isn’t an image box and gets no default. Its fence now asks for them (`{padding-block=s controls}`), as the design’s decision 3 says: figure 0.4.0, on CMD-593 (commit after c12662e). `controls=false` on a use takes them away. Restart `compmd-pack dev` to see them.
