+++
id = "01a21652-d2ca-75e9-b78b-03e6a10ca0cf"
number = 164
title = "The preview page on compmd devtools"
status = "approved"
tasks = ["CMD-425"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T05:27:36Z
updated = 2026-11-26T05:29:17Z
+++

The preview's page on `@compmd/devtools` (editor-support.md decision 8), as the answers on the task settled. Q1 b: the events carry only the text and the line, and the page fetches the rest from the server's routes. Q2 a: the app in `npm-packages/devtools/preview/`, built into `crates/lsp/preview/`. The task's first commit, e75bb6f (`View.scrollToLine` through the renderer and the sandbox), isn't in this range: three other tasks' commits came after it. Its diff is `git show e75bb6f`.

## @compmd/devtools

- `mountPreview(target, { sandbox, events, request, registries?, stylesheets? })` and `Preview.svelte`: the page full window, with the CompMD Inspector (`Inspector.svelte`, on the page's view) behind a second tab.
- `follow.ts`, the loop:
  - the first `change` event opens the document with `request()` and the latest text; each change after it is an edit;
  - once the page has painted a change, the page scrolls to the change's line, and at once when only the line moved;
  - `reload` asks for the request again and opens the document with it; a fetch that comes back after a later one is ignored;
  - a request that fails says so, and the next change asks again.
- `Editor.follow(text)` and `changeOf(before, after)` (`edit.ts`): the edit between two texts, the same splices the editor's inputs make.
- README: *The preview*.

## The language server's page (`npm-packages/devtools/preview/`)

- A private package, `@compmd/lsp-preview`. `main.ts` mounts the preview on the routes beside the page: `events`, `request.json`, and `registry/` for every pack (`fetch: "host"`).
- `vite.config.ts` builds the page into `crates/lsp/preview/page/` and the bundle into `crates/lsp/preview/compmd/`, with no `source`, so the page takes the frames' origin from the server. `crates/lsp/.gitignore` leaves the build out.
- Browser tests in Chrome and WebKit, the app built and served by `vite preview`, with the server's routes played by a plugin. They check that the page renders the text and follows an edit, scrolls to the line being edited, and shows the Inspector behind its tab and the page again.

## For CMD-426

The routes the page reads are now in CMD-426's description and in decision 8: `events` (`change`, `reload`), `request.json`, `registry/`, and the frames' origin from `globalThis.__COMPMD__`.

## Check

- The unit tests of `changeOf`, `Editor.follow` and `Follower`, and the browser tests above.
- `cargo make --time-summary ci` passes, in 325 s.
