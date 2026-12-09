+++
id = "01a20f5a-1a50-710e-b1b4-21434323393d"
number = 122
title = "A frame that navigates itself is not admitted again"
status = "approved"
tasks = ["CMD-271"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T20:58:12Z
updated = 2026-11-24T22:20:26Z
+++

A frame that navigates itself is no longer admitted again (audit S1, B8). This is the simpler fix agreed with the maintainer. Only use frames ever greeted a second load, so only they change behaviour. The page and compile frames are failed at once instead of hanging.

**The rule.**
- `frame-loads.ts` (new) makes a sandboxed frame (`sandboxedFrame`) and tells a load the parent started from any other (`followLoads`).
- **A use frame** connects after each load it started. After any other load, a self-navigation or its element moved, it gives nothing to what loaded and sets its `src` again. Three such loads within 10 s fail the frame with the new failure `navigated`, and its use shows its fallback (W118).
- **The page frame and the compile frame** are greeted once, as before. A second load fails them at once. The page frame reports an error. The compile frame fails its waiting requests, and the next compile makes a new one.
- **The compile frame's version (B8):** it now says "is of protocol version N" instead of looking as if it never loaded.

**`runCheck`** makes a frame of another origin in the host's page, and passes only if the page's policy refuses it (`securitypolicyviolation` with `frame-src`). The page's `frame-src` governs every navigation of its frames, a frame's own included.

**Hosts that run the check:**
- The Developer's Guide's chapter 18 example server now sends its pages `frame-src` from `cspFor`. The chapter's snippet and its walk-through say why.
- The sandbox README lists the new check.
- The Tauri example's policy had `frame-src` already.

**The `host` port leak:** each connect made a new channel and `serveHost` listener, kept until the use was destroyed. Now a use frame keeps only its last load's, closing the one before.

**`navigated` is added wherever the reasons a frame went are listed:** `ChildFailure`, `Gone`, `protocol.schema.json` (which was also missing `unloaded`), and devtools' console.

**Docs.** The design's decision 10 and the protocol's decision 5 say what was built, with a note on how the rule was revised. The cap is "three within 10 s", not "with no `ready` between them" as the task first said: a restarted frame says `ready` before its code navigates again, so that rule never stopped a loop.

**Tests**, in Chrome and WebKit:
- `test/navigation.test.ts`:
  - a use frame whose code keeps navigating fails as `navigated`, and its loads stop;
  - a use frame whose element is moved boots again and draws;
  - a page frame that navigates fails with an error.
- `test/check.test.ts`: the check fails a page without `frame-src`, and passes with a `<meta>` policy that has only `frame-src`.
- `compiler.test.ts`: a version mismatch, and `fail`.

**To check:** the test that keeps navigating goes to the frames' own `strict.html`, which every host allows. A navigation to another origin is the `frame-src` check's case.
