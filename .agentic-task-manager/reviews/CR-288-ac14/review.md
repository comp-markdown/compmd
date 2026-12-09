+++
id = "01a2391c-8199-7073-84ec-b9575a9eac14"
number = 288
title = "The blog dev servers build once for a page and the files it asks for"
status = "approved"
tasks = ["CMD-536"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T23:34:59Z
updated = 2026-12-03T00:12:32Z
+++

The blog's dev servers built the whole blog again for every request under `/blog/`. A post with framed examples asks for about 50 files at once (42 frame files, the packs, its data), so about 50 builds ran side by side: the charts waited 17 s, then 3 min, and the website's dev server ran out of its 4 GB heap.

What to check:

- **`SharedBuild`** (`npm-packages/blog/src/shared-build.ts`, exported from `@compmd/blog`): built once, shared by every request until `drop()`, those waiting on a build included; a failed build is dropped so the next request tries again. Unit tests: 50 requests at once build once, a drop builds again, a failure retries.
- **`isPagePath`** (`serve.ts`): a page (a folder, or its `index.html`) drops the build, so a page still shows the working tree as it is when asked for (`docs/blog.md`, decision 2). The files it asks for, a frame's `strict.html` included, come from that build.
- **Both dev servers use it:** `cblo dev` (`serve.ts`) and the website's `blogInDev` (`website/vite.config.ts`). Each also drops the build on any change its watcher sees.
- **Measured:** `blog/more-components` in the website's dev server now draws its charts 0.12 s after scrolling to them (17 s and 3 min before), and the server stays up. `website/build/dev.test.ts` (19 tests, the blog's reload on a save among them), `@compmd/blog`'s 71 tests, and lint pass.
- **Docs:** `website/docs/blog.md` decision 2, and `docs/blog-tool.md` on `cblo dev`.
