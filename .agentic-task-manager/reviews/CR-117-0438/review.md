+++
id = "01a20ed5-cf82-7724-991b-61a41bde0438"
number = 117
title = "The not-drawn-yet test waits for each use"
status = "approved"
tasks = ["CMD-401"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T18:33:43Z
updated = 2026-11-24T18:44:28Z
+++

`test/not-drawn-yet.test.ts` (host mode) waited for the inline use's fallback to go, then expected the block use's fallback to be gone too. Each use shows its fallback until its own frame has drawn (spec §7.4), so the inline use can draw first. When it did, the test failed, and on this machine it did every time.

The test now polls until neither fallback is shown. The sandbox package's tests and `cargo make ci` pass.
