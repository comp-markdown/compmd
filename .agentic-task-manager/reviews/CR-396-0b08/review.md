+++
id = "01a252e8-d639-772a-a749-b70413bc0b08"
number = 396
title = "guitar-tab: tabs and scores with alphaTab, and md.fallback for a rendered code block"
status = "approved"
tasks = ["CMD-330"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T23:48:40Z
updated = 2026-12-07T23:55:56Z
+++

The guitar-tab pack, and the spec rule it needed. (76ab4e0, in the range, only adds a task.)

**The pack** (`compmd-packs/guitar-tab/`):

- `guitar-tab` is a leaf over a Guitar Pro (3 to 8) or MusicXML file, its `src`, a `file` param with `accept`. It also takes alphaTex as `tex`.
- `alphatex` is a `compmd` definition that renders ` ```alphatex ` blocks: `:: guitar-tab[{{md.fallback}}] {tex=(code)}`. A code renderer's `code` must be a required string, so one component can't be both. This way alphaTab is in one module, not two.
- alphaTab 1.9.0 runs in the strict frame: its core entry (no worker asset), workers off, player off, logging off. Bravura comes inlined and is given to alphaTab as a `blob:` URL. The score takes the page's text colour, and the "♪ alphaTab.net" mark stays, as alphaTab's licence asks.
- The demo's Greensleeves file is written by `scripts/songs.ts` from alphaTex in the repository; the pentatonic MusicXML is hand-written; `songs/` ships with the pack.
- THIRD-PARTY-NOTICES holds Bravura's copyright and the OFL in full (its condition 2), and says where alphaTab's source is.
- Version 0.1.0 in `versions.json`; the pack is in `unreleased.json`; the release is CMD-636.

**The spec** (§7.2, §7.7, §8.1, decided 2026-12-07): in a definition that renders a code block, `md.fallback` is the block's `alt`, else its code, as text. Before, it was empty, and the score had no accessible name. The processor holds `md.fallback` as `FallbackContent` (`Written` nodes or `Text`). Conformance: `expand/code-renderer-md-fallback`.

**Worth checking:**

- A broken block shows its `alt`, not its alphaTex: the inner `guitar-tab` leaf's fallback is its text, by the rule above. The README and the demo say so.
- The unit tests cover only the settings: alphaTab refuses happy-dom. Drawing, the label, the failure and dark ink are in the browser test, in Chrome and WebKit.

Tests: processor 691, conformance, the pack's unit and browser tests; `cargo make ci` green.
