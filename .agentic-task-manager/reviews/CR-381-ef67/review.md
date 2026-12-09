+++
id = "01a25162-c659-7416-bf32-9eda1f93ef67"
number = 381
title = "The pack release's CI on Linux: data-table's headings wrap; Tauri's serde_json"
status = "approved"
tasks = ["CMD-626"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T16:42:37Z
updated = 2026-12-07T16:48:27Z
+++

The pack release of 2026-12-07 (chord, chord-sheet, music-abc, qr-code 0.2.0, data-table 0.2.0) failed in its `cargo make ci` step, and the Tauri workflow failed on the push before it.

- **data-table's headings wrap.** *Fits a narrow box* failed on Linux in Chrome and WebKit. In a 600 px window the four quake columns came to 520 px in a 506 px box. The headings didn't wrap (`white-space: nowrap`, from 0.1.0, when the table took the box's whole width). Linux's fallback font is wider, so "magnitude" and "depth (km)" were 141 and 144 px there, against 120 and 121 px on macOS. A heading now wraps at its spaces. Its sort arrow has no break before it, so it stays with the last word. data-table 0.2.0 isn't on npm yet, so its version stays. The test's poll also waits up to 10 s, since the frames follow a narrowed window later than a second on a slow runner.
- **Tauri:** the plugin's and the example app's own lockfiles still had serde_json 1.0.154 (RUSTSEC-2026-0649, RUSTSEC-2026-0650; CMD-623 updated only the root's). They now have 1.0.157, and so does the Zed extension's.

Then the release runs again: `cargo make release-packs`, then `cargo make approve-packs`.
