+++
id = "01a24f25-2d51-7662-b091-47c5cac41d42"
number = 366
title = "The music pack: sheet music from ABC, played offline"
status = "approved"
tasks = ["CMD-327"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T06:16:06Z
updated = 2026-12-07T06:46:01Z
+++

The music pack, `@comp-markdown/music` 0.1.0: ```abc blocks drawn as sheet music with abcjs 6.7.3, played offline in the strict frame.

What to check:

- **The sound font** (`scripts/piano.ts` → `src/piano.ts`): FluidR3's piano from gleitz/midi-js-soundfonts at a pinned commit, checked by SHA-256, one note in three (30 notes, 0.9 MB base64). The notes between are made on play by resampling a neighbour a semitone (`src/notes.ts`), so all 88 keys play within the design's 0.5–1 MB.
- **Every instrument plays on the piano**: the cache entry for each General MIDI name points to the same notes, so a tune asking for a violin still plays.
- **The notes ship in the module** (1.42 MB): a pack's module is one file with no chunks, so "loads only on play" became "decoded only on play". This is written into the design's Music section.
- **Failing on abcjs's warnings**: abcjs reads prose as notes (every letter A to G is one), so a block it warns about shows its ABC and reports W118. That's stricter than drawing what it can; it matches how graphviz and mermaid fail.
- **G9 is settled**: pressing play starts Web Audio in Chrome and WebKit under `sandbox="allow-scripts"` (browser tests).
- **Print**: the button is hidden by an adopted `@media print` sheet; the score prints.

The task is done once 0.1.0 is on npm and the index lists it (placeholder, release, listing; `music` is in `unreleased.json` until then).
