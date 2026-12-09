+++
id = "01a22efd-4c88-749a-931c-d5d034c755cf"
number = 242
title = "Host styles in the Developer Tools preview"
status = "approved"
tasks = ["CMD-496"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T00:24:41Z
updated = 2026-12-01T00:33:37Z
+++

Round 2 (the circling on the calendar's dates, asked in chat):

- **Hand-drawn circles a calendar's marked days in marker**, as settled: the style itself styles `@comp-markdown/calendar`'s event days. The pill's tint goes, and a loop goes round the date, overshooting where it started. The loop is an inline SVG used as a mask, which the strict frame's `img-src data:` allows, filled with the accent, so it is orange in light and dark. No two neighbours are drawn alike: the tilt and squash change with the week, the loop's direction with the day. In a use's own frame the calendar's sheet comes after the host's, so the rules start with `:root` to win.
- Test: the calendar's page in Chrome and WebKit, where Hand-drawn draws the loop and drops the pill, and Reference brings the pill back. Looked at in the browser, light and dark.
