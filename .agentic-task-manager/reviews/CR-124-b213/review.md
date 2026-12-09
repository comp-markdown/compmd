+++
id = "01a20f97-4f1d-769a-abc2-f1cf7a8fb213"
number = 124
title = "Compile requests matched by id, with a timeout"
status = "approved"
tasks = ["CMD-273"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T22:05:04Z
updated = 2026-11-24T22:20:38Z
+++

Compile requests are matched by id, with a timeout (audit S3, B8). This is the narrower fix agreed with the maintainer.

**The bug.** `connectCompiler` kept pending compiles by component name. A document and an example can define one name, and both are compiled at once. One request then got the other's code, which was cached under the wrong source's key, and the other never settled, so the view never rendered. A compile frame that stopped answering after `ready` left uses waiting for good.

**The fix:**
- **Ids.** `compile`, `compiled` and `failed` carry an `id`, the host's own count. An answer settles only the request with its `id`, and one with no request waiting, or one that timed out, is dropped.
- **A timeout.** Each compile has `COMPILE_MS` (30 s) of awake time from when it is sent. Then it fails with a message naming the component, and the component's uses show their fallbacks.
- **The protocol version is now 4.** The schema requires the `id`. The sandbox README's 0.11.0 entry lists the version and this sprint's sandbox changes.
- **Docs.** The protocol's decision 6, its tables and version history, and the design's decision 10 say what was built, with a note on what was left out and why.

**Left out of the first text, since it fixed nothing ids on compiles don't:**
- ids on `image` and `fetched`: the same URL wants the same file, and only the host's page answers;
- a newer request rejecting an older one;
- a shared request/answer helper, which would have had one user.

**Tests:**
- Unit: two compiles of one name answered out of order each get their own code (the old code left the first unsettled); an answer with an unknown `id` is dropped; a compile never answered fails after the timeout (fake timers on a stand-in port).
- Browser, in frame and host mode, Chrome and WebKit: a document's `label` and an example's, both TypeScript through the compile frame, each show their own text.
