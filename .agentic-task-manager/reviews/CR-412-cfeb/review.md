+++
id = "01a25846-2f51-7546-82a9-2320f5edcfeb"
number = 412
title = "music-abc: a cursor follows the tune while it plays"
status = "approved"
tasks = ["CMD-649"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-09T00:48:44Z
updated = 2026-12-09T08:52:21Z
+++

music-abc 0.2.0: while a tune plays, a cursor follows it, as the abcjs editor does.

**What it does:** `src/cursor.ts`. abcjs's `TimingCallbacks` gives each event as the tune plays, with the notes' elements (the score is drawn with `add_classes`) and their place. `ScoreCursor` marks those notes with `music-abc-playing` and draws a thin `rect` just before them in the score's SVG; the next event unmarks the last; the end of the tune, or Stop, clears both. The line is a `rect`, not a `line`: a vertical line's box has no width, so a browser (and Playwright) counts it as not shown.

**To check:**
- Colours: the accent is a blue per scheme (`accentOf`), set on the drawing as `--music-abc-accent`; the stylesheet fills playing notes with it on the screen only (abcjs writes its ink as a `fill` attribute, which the rule overrides).
- Print hides the line (and the button, as before); `prefers-reduced-motion: reduce` hides the line and keeps the marked notes.
- Timing starts right after the synth starts, both at the tune's own tempo (abcjs's default when it has none). Nothing new reaches the network.
- Version 0.2.0 in `versions.json`, `package.json`, the signature and the README; its release joins CMD-651.

**Tests:** 6 unit tests of the cursor with abcjs's timing stood in for; the page test in Chrome and WebKit now checks, while the scale plays, a visible line and a note in the accent colour, both gone after Stop, and with reduced motion the notes marked without the line. 12 page tests pass, lint and `cargo make pack-versions` pass.

**Seen once, not from this change:** one run's Chrome play test failed before any cursor code ran: the click on Play didn't reach the button while Playwright scrolled its frame into view (the frame went from y 1682 to 166; the button was where it had been in the frame). The next run passed. I don't know its cause yet; it's worth its own task if it shows on CI.
