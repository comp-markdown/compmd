+++
id = "01a24f9e-2280-7141-a78c-556c9eb1ab52"
number = 375
title = "chord-sheet: ChordPro chord sheets, transposable"
status = "approved"
tasks = ["CMD-329"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T08:28:13Z
updated = 2026-12-07T08:59:25Z
+++

The `chord-sheet` pack (item 18): a code renderer for ```chordpro blocks, with its own ChordPro reader (G7: chordsheetjs is GPL-2.0).

## What to look at
- `src/song.ts`: the song as read. Its heading's facts, its parts (verse, chorus, bridge, tab, grid, or none), and lines (lyrics as runs of a chord and its words, comments, verbatim tab and grid lines, gaps, `{chorus}`).
- `src/song-reader.ts`: `songOf`.
  - Reads chords in a line, the heading's directives by long and short names, comments, start and end of parts with a label, `{chorus}` by the last chorus's label, and `#` lines (kept as written inside a tab or grid).
  - Unknown directives are skipped.
  - An unclosed `[` or `{`, or a part ended that isn't open, throws, naming the line.
- `src/transposition.ts`: the root and the bass move, the quality stays. Notes are spelled with flats in a flat key and sharps otherwise, or as written without a key. Keys are written as they usually are (`Bb`, `F#m`).
- `src/sheet.ts`: HTML in the page's text and colours.
  - Each run is an inline-flex column, the chord over its words; a line without chords is plain text.
  - A chorus has a rule beside it, and is labelled for screen readers.
  - It prints as it shows, with `break-inside: avoid` per line.
- `src/chord-sheet.ts`: `draw` with `code` and `transpose`. `transposed` moves the key too.
- `index.comp.md`: the signature, `renders: [chordpro]`, with `transpose`. `package.json` gives the editors the `chordpro` language with `.cho`, `.chordpro`, `.chopro` and `.crd`.
- `demo.comp.md`: public-domain songs.
  - Amazing Grace: a verse.
  - Oh! Susanna: a verse, its chorus, a comment and `{chorus}`.
  - Scarborough Fair at `transpose=-2`: E minor to D minor, its chords in flats.
  - Row, Row, Row Your Boat: a leaf from frontmatter.
  - A song with a mistake.

## Checks
- 20 unit tests (reader, transposing, component in happy-dom) and 8 browser tests in Chrome and WebKit:
  - every song draws, each chord over its words;
  - the transposed chords and key;
  - the mistake reported as W118 with its line;
  - the sheet prints.
- Lint is clean, and `cargo make pack-versions` passes. 9 KB minified, with no library.
- `versions.json` (0.1.0), `unreleased.json`, the workspace and the lockfile, and `docs/first-components.md` are updated.

Done once 0.1.0 is on npm and in the pack index.
