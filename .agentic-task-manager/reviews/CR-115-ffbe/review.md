+++
id = "01a20e9c-db73-7600-8332-70f32cd5ffbe"
number = 115
title = "Blog: the watch test holds under load"
status = "approved"
tasks = ["CMD-400"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T17:31:30Z
updated = 2026-11-24T17:42:22Z
+++

The blog watch test held only on a quiet machine. It failed three CI runs today at load averages of 13 to 15, getting `["page", "client"]` instead of `["client"]`.

## Why
It saves a post, then a folder pack's document. Two separate `fs.watch` watchers see them. `watchBlog` reports saves within 50 ms of each other (`SETTLE`) as one change. Under load the two watchers' events arrive further apart than that, so the test was relying on the machine's speed.

## Change
- `watchBlog(sources, onChange, settle = SETTLE)`: how far apart saves may come and still be one change. The default stays 50 ms, so `cblo dev` still answers a save at once. The doc says what it promises.
- The tests pass `TOGETHER` (400 ms), so the saves they make one after the other come together by the watcher's promise.
- I didn't change `SETTLE`. Nothing shows the watcher misses saves that a person makes together; only a test's two writes in a row on a loaded machine came apart.

## Checked
Ten runs of `blog-watch.test.ts` passed while `cargo make site` loaded the machine, at load averages of 9 to 12. CI runs before the review opens.
