+++
id = "01a20bab-f668-7005-b96e-446bc34b3eed"
number = 95
title = "Servers that survive bad requests, a build that deletes only its output"
status = "approved"
tasks = ["CMD-299"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T03:49:08Z
updated = 2026-11-24T16:55:42Z
+++

Closes audit S23, S24, S29 (blog parts), R9, R10 and A11: servers that survive bad requests, a build that deletes only its output, and nothing written that shouldn't be.

- `static-site.ts` (blog, exported): one way to answer a site's file from Node: the content-type table (`contentTypeOf`), a request's path read without throwing (`requestedPath`: `%zz` and `//` are `undefined`), `isFromThisMachine` (the `Host` must be localhost, 127.0.0.1 or [::1]), `sendFile` with `nosniff`, `sendBadRequest`. `cblo dev` uses them all, and the website's `serveFolder` uses the path, the 400 and `sendFile`. I put them in `@compmd/blog`, which the website already depends on, rather than a new package. The website's dev server keeps Vite's own Host check.
- `cblo dev`: a bad path or another site's `Host` is a 400; the build's success callback can no longer leave an unhandled rejection (`.then().catch()`, which answers 500 or ends the response). `fileFor` never throws.
- `cblo build`: `--out` is read against the blog's folder, and `outputFolder` refuses the blog itself, a folder holding it, and anything in `posts/`. One folder walker (`folder-paths.ts`) leaves out dot files for both posts and their files. A post left out (a draft) has its folder left out too.
- Inline code: `inScript` (`<` as `<`) for the giscus loader and the live post's data, `inStyle` (`<` as `\3c `) for a page's `<style>`.
- Registry `toNodeListener`: a request that makes no fetch `Request` (`TRACE`, `Host: [`) is a 400; a body that fails midway destroys that response only.
- Tests: the dev server's 400s and `nosniff` (`cli.test.ts`, with Node's own client to send a `Host`); `--out` of `.`, `..`, `posts`, `posts/out` refused and `dist` written; a draft's folder and a dot file not written; the escapes (`html.test.ts`); the website's 400 and `nosniff`; the registry adapter's 400s and a failing body, each followed by a request still served.
- The blog's README says what `--out` takes.

To check: `--out` used to be read against the working directory. `cblo` runs in the blog's folder, so it means the same there; run from elsewhere with a relative `--out`, it now lands in the blog's folder.
