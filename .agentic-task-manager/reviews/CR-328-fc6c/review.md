+++
id = "01a24596-ad7f-71a3-8d7d-c20f5006fc6c"
number = 328
title = "Scheduled posts: a post dated ahead waits for its day"
status = "approved"
tasks = ["CMD-539"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T09:43:52Z
updated = 2026-12-05T20:33:01Z
+++

A post dated after the build's day is scheduled: left out of everything `cblo build` writes until a build on its day, and shown by `cblo dev` with the drafts, marked *Scheduled*. As settled on the task (2026-12-05).

## What to check

- **The day** (`zone-day.ts`): the build's `now` in the blog's `timezone`, a new optional field of `blog.config.json` (an IANA name, checked with `Intl`; `UTC` by default). A post dated today is out; tomorrow's is scheduled.
- **One rule for every list** (`posts.ts`): `Post.scheduled`, and `isPublished` (neither a draft nor scheduled), used by `readPosts` and `buildSite`. So the list, the tags' pages, the feed, `posts.json`, the sitemap, the neighbours' links, and the post's own folder of files all leave it out as they leave a draft out. `readPosts` takes the build's `now` (current time by default, as `buildSite`).
- **The mark** (`pages.ts`): "**Scheduled** for 26 November 2026" in the post's meta line, in the list and on its page, only where drafts are shown.
- **No daily run in cblo**: the Author's Guide (chapter 19) has a section with a daily GitHub Actions build for GitHub Pages, its limits (UTC cron, late starts, stopped after 60 days without a commit). The README and `docs/blog-tool.md` say the same in short.
- **API**: `BlogConfig.timezone` is new and required on the type (filled by `configOf`), `Post.scheduled`, `isPublished`; noted in the README's 0.17.0 line.

## Tests

`zone-day.test.ts` (days across zones, names that aren't zones), `posts.test.ts` (today against tomorrow; Istanbul's day before UTC's; with drafts), `build.test.ts` (left out of every file, marked with drafts, there on its day with its files), `config.test.ts`. Blog: 76 tests pass, lint clean; guides: 295 pass; the website type-checks.
