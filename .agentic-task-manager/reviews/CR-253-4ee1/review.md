+++
id = "01a2301c-a5a1-72ad-b7ed-4495b9f04ee1"
number = 253
title = "Playground: / in the editor opens the site search"
status = "approved"
tasks = ["CMD-498"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T05:38:33Z
updated = 2026-12-01T05:40:34Z
+++

The fix for the bug you reported: typing `/` in the playground's editor opened the site's search.

**Cause:** the site's search key (`src/search.ts`) skips a key pressed in a field, but it read the event's `target`. The playground's editor is in the Developer Tools' shadow root, so a key pressed there reaches the page's listener retargeted to the shadow root's host, which isn't a field.

**Fix:** read where the key was pressed, the first entry of `event.composedPath()`.

**Test:** `playground/test/search-key.test.ts`, in Chrome, on the built playground:
- it types `A path: a/b` in the editor and checks that the text arrives whole and search stays closed;
- `/` elsewhere in the page still opens search.

I ran it against the old check: it fails there as you saw, typing stopping at `A path: a`. happy-dom doesn't retarget events from a shadow root, so a unit test can't show the bug; `src/search.test.ts` keeps a plain field test and points to the Chrome one.

The website's tests (196) and lint pass.
