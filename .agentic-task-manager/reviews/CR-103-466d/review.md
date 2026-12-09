+++
id = "01a20bf6-48fe-7535-90b5-4aaa9bf2466d"
number = 103
title = "Blog: outputs that never collide, and errors that name the post"
status = "approved"
tasks = ["CMD-300"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T05:10:19Z
updated = 2026-11-24T16:55:53Z
+++

The blog's audit findings, B15 to B18, I3, and the smaller ones.

**Already fixed before this task:** B15 (CMD-383, CMD-384) and I3 (CMD-384). `ClientCache` doesn't keep a failed build. The dev server forgets the script when `compmd.config.json`, `package.json`, a lock file or a folder pack changes (`blog-change.ts`). `packsOf` reads the packs through `@compmd/vite`'s `loadApp`, as the plugin does. Nothing changed for these here.

**B16, colliding outputs:**
- `SiteFiles` (`site-files.ts`): the build's files, each by its path and what wrote it. A second write at a path throws a `BlogError` naming both owners, such as `tags/c/index.html would be written twice: by the page of the tag "C", and by the page of the tag "C++"`.
- `buildSite` writes everything through it: the posts' files, the page's script, each page, the stylesheet, the feed, `posts.json` and the sitemap.
- `postOf` refuses a post file name that isn't a slug (`My Post.comp.md`, and it suggests `my-post.comp.md`). It also refuses a tag whose slug is `""` (`+++`). Both name the post.

**B17, crashes without naming the post:**
- A date that matches `YYYY-MM-DD` but isn't a calendar day (`2026-13-45`, `2026-02-30`) is a `BlogError` naming the post.
- The `lang` that crashed was `blog.config.json`'s: `Intl.DateTimeFormat` threw on it. `configOf` now checks it with `Intl.getCanonicalLocales`.
- A post's own `md.lang` never crashed. The processor takes it and the renderer writes it, so the blog doesn't check it here; that is the spec's business.

**B18:**
- `renderPost` takes `{ up, base }` and also returns `feedHtml`. That is the same HTML with relative links and images made absolute against the blog's address, so the feed has no `../` meant for the post's page.
- A post's `files` are its folder's UTF-8 text files only (read with a fatal decoder). A photo is no longer read as text and inlined in a live post's page JSON. Built output still copies every file as bytes.
- Limit: a live post still inlines every text file in its folder, not only the ones it reads, because the processor doesn't report which files a document read.

**Smaller ones:**
- `cblo new` and `create-blog` take today from the local calendar (`localDay`, one copy in each package, since `create-blog` depends on nothing).
- `npm create @compmd/blog .` names the blog after the folder it is run in (`packageNameOf`, `titleOf`). A name that would start with `.` or `_` loses that character.
- `cblo dev --port abc` (or `0`, `65536`, `80.5`) is a `BlogError`.
- `/blog` redirects to `/blog/` as `/` does.

**Tests:** one or more per fix in `site-files.test.ts`, `posts.test.ts`, `config.test.ts`, `build.test.ts` (the three collisions and the feed's absolute image), `cli.test.ts`, `local-day.test.ts` and `create.test.ts`. `cargo make ci` and `cargo make site` are green.
