+++
id = "01a25a0a-2569-7017-89fb-96c44fb73fa0"
number = 413
title = "Design: playing the music packs through abcjs"
status = "open"
tasks = ["CMD-650"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-09T09:02:24Z
updated = 2026-12-09T10:40:48Z
+++

The design for CMD-650, before any code: how chord, chord-sheet and guitar-tab play through abcjs, with a cursor.

Please check:
- Decisions 3 to 5: how each component says what it plays in ABC (a chord's strings as voices, a sheet's chords as chord symbols with abcjs's accompaniment, a tab's beats from alphaTab's score) and how the cursor maps abcjs's events back.
- Decision 6: 100 beats a minute when nothing gives a tempo.
- Decision 8: CMD-621 skipped, done by this task.
- The three questions: the player as a library pack or a copy in each pack (sizes in question 1), piano or guitar, and accompaniment or real strums for chord-sheet.
