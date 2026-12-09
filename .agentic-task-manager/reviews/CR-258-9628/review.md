+++
id = "01a2307b-b024-76bd-81ae-a1f736139628"
number = 258
title = "Our packs name their demo and picture"
status = "approved"
tasks = ["CMD-502"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T07:22:22Z
updated = 2026-12-01T07:51:35Z
+++

I3 of the pack index: each of the 16 packs in `compmd-packs/` names its demo and its picture, and publishes them with its next release.

- **Each pack's `package.json`**: `compmd` gains `"demo": "./demo.comp.md"` and `"preview": "./preview.png"`. `files` gains the demo, the picture, and the files the demo reads: `data/` for calendar, chart, data-table, weather and word-cloud; the yaml files for gallery, timeline and badge; `labels.comp.md` for badge; and the whole of `images/` for figure and gallery.
- **The pictures**, `compmd-packs/*/preview.png`, 22 to 81 KB each. They are taken by **`tools/packs/take-previews.ts`**: the first screen of the demo in the pack's test page (`servePack`), in Chrome, light, 960 by 540. Any origin dialog is declined, so the weather picture shows its CSV examples. `tools/packs` now depends on `@compmd/pack` and `playwright-core`. `@compmd/pack` exports `MAX_PREVIEW_SIZE`.
- **Two fixes to CMD-500's demo check**, found by running it on these packs:
  - The demo is now processed with every document and data file the pack publishes. Before, it got only what the demo's own frontmatter names, but a demo's examples (`compmd {render=both}` blocks) are documents of their own with their own data. As a result, every demo that read a data file failed with F026.
  - **F028 is no longer counted** as the pack's error, for the pack's document or its demo. Under spec §8.6, data from another site is disallowed until the reader allows its origin, and nobody is asked during the check. So the weather demo, which reads Open-Meteo, could never pass. **Please check this choice.** The other option would be for the check to allow every origin and fetch, which would make the build depend on the network.
- **Tests**: a demo whose example reads a data file, failing while `files` doesn't publish it and passing once it does; and a demo that reads a URL, which passes (I confirmed it fails without the filter). There are also tests for the script's pack list and its 16:9 clip.
- **Docs**: `docs/releases.md` decision 8 says how the pictures are taken.

Checked: all 16 packs build, with `compmd-pack build` running the publish check. `@compmd/pack` lint and tests (101) pass, and so does `cargo make scripts`. I looked at each picture.
