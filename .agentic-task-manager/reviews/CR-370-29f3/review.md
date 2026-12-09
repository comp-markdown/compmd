+++
id = "01a24f36-93c2-712e-abef-6492d68029f3"
number = 370
title = "chord: guitar and ukulele chord diagrams"
status = "approved"
tasks = ["CMD-328"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T06:35:06Z
updated = 2026-12-07T07:21:58Z
+++

`@comp-markdown/chord` 0.1.0: `chord`, a leaf drawing a guitar or ukulele chord diagram with svguitar.

- **By name:** chord-symbol reads the name by its notes, so chords-db's voicings are found by the chord's intervals and bass, not its spelling (`Am7`, `Amin7`, `A-7` are one chord; slash chords by their bass). `transpose` moves it before the lookup, and the title names the chord it moves to. `voicing` picks another of chords-db's voicings.
- **By fingering:** `frets` (`x32010`, or space-separated once a fret has two digits), counted from its first fret when high on the neck; `transpose` with `frets` is an error rather than a guess.
- Drawn in the page's text colour, 8rem wide by default; barres as bars.

To check: the names it should find and doesn't, the errors' wording, the demo, and the size: 683 KB, most of it chords-db's two books (450 KB of JSON; their `midi` arrays could be trimmed by a build step if that matters). Tests: 16 unit tests, 6 browser tests in Chrome and WebKit. Not looked at by eye beyond the tests. Done once 0.1.0 is on npm and in the index.
