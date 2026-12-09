+++
id = "01a22e41-8851-707f-a5e7-0302ee3da7ad"
number = 240
title = "Component: calendar"
status = "approved"
tasks = ["CMD-322"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T20:59:36Z
updated = 2026-12-01T00:33:13Z
+++

Round 2 (c3, rely on the host's style): no `look` param. The calendar's look is the host's theme, through the spec's tokens (§9.4, §9.5), each with its default where the host sets none:

- event days on `--compmd-surface-accent`, in `--compmd-text-accent` (the accent), rounded by `--compmd-radius-full`; the listed dates in the accent too;
- weekday names in `--compmd-text-muted`, over a `--compmd-border-subtle` line;
- spacing by `--compmd-space-m` and `-l`; the host's font, inherited.

A host's theme, a hand-drawn one included, is so the calendar's. The page test checks an event day in the default accent, then in one the frame's root sets. The README says it.
