+++
id = "01a20b63-195c-7552-a7f6-1fa732a8ff80"
number = 89
title = "The name suggestion bounded"
status = "approved"
tasks = ["CMD-281"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T02:29:33Z
updated = 2026-11-24T02:44:22Z
+++

Closes audit S7: the name suggester no longer builds a `|a| × |b|` matrix over names of any length.

- Only the first 64 letters of each name are compared (`COMPARED`), lower-cased as they are read, without lower-casing the whole name first.
- A candidate whose length alone rules it out (`within_reach`: the distance is at least the difference in length) is never measured.
- `distance` keeps three rows (the one two back, for a swap; the last; this one) instead of the whole table.
- The likely-misspelling rule is unchanged (`close_enough`: at most a third of the longer name's letters differ), now on the compared letters.
- Tests: the existing cases; a three-swap case; two 50,000-letter names compared by their first letters; the length filter's bounds, and a 1,000,000-letter candidate not measured.

To check: two long names that differ only after their 64th letter now count as equal; for a suggestion that's fine, since it only names the nearest.
