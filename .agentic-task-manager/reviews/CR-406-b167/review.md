+++
id = "01a257d4-bb6d-71e0-89d7-4c89d416b167"
number = 406
title = "Release: CompMD 0.18.0"
status = "approved"
tasks = ["CMD-642"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T22:44:49Z
updated = 2026-12-08T23:11:59Z
+++

CompMD 0.18.0 is released: `v0.18.0` at ac86658, the npm packages approved, the crates published. The version commit was 1726f0b4 (2026-12-07). Today's commits:

- **The READMEs' 0.18.0 lines** for what came after the version commit (b146e97): `@compmd/sandbox`'s settling (a frame off screen settles, settled waits for each frame's last size), `@compmd/render`'s `measureZoomViews`, `@compmd/pack`'s `servePack` `document` option.
- **The Vite example's inspector test** (7ed55c4) failed on CI's Linux WebKit: its 4 s for the page to settle also had to cover the dev server compiling the example on its first load. `beforeAll` now loads each mode once, under the hook's own timeout, so the 4 s are the settling.
- **Mermaid's dark-theme test** (ac86658) polled the diagrams' fill for 1 s, which seven diagrams drawn again in WebKit on Linux outran. It now waits for the settle after the switch: the switch takes the settled mark off at once, and `scheme` is a change each frame answers, so the page settles once every diagram has drawn in the new scheme.

CI is green on ac86658, and the release workflow passed.
