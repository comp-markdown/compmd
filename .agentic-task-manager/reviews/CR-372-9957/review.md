+++
id = "01a24f6e-798e-771d-84e2-9513d57e9957"
number = 372
title = "Sandbox: open() takes resolve and files, per view, in both modes"
status = "approved"
tasks = ["CMD-614"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T07:36:09Z
updated = 2026-12-07T08:23:50Z
+++

`open()` takes, per view, `resolve(destination, kind)` and `files(url, kind)` (IN-18, IN-19).

What to check:

- **One place for both modes:** `src/document-folder.ts`. It resolves a relative destination (not a fragment, a URL with a scheme, or a pack's file under `packs`) and remembers the addresses images and fonts resolved to. `files` is asked only for those addresses, by kind.
- **Host mode:** `createPage` gets the folder's resolver. `hostImages` and `hostFonts` show a file `files` gives from a `blob:` URL, else load the address.
- **Frame mode, which differs from the task's plan:** no frame protocol change. The page frame already names every image and font file it asks for, and every link it sends, as the document has them, so the host's page resolves them there (`PageImages.file`, the frame's `link`). The frame never sees the addresses. A use frame's link in host mode is resolved the same way.
- A file from `files` must be an `image/` type to show as an image. A font's resolved address is fetched only from the page's origin, as before.
- **Tests:**
  - unit tests in `src/document-folder.test.ts`;
  - browser tests in `test/relative-destinations.test.ts`, in Chrome and WebKit, both modes: a served relative image, one from `files`, a font from `files`, and a link (in frame mode a real click, which comes as `link` resolved; in host mode the `href`).
- README: the 0.18.0 entry, the example, and a paragraph.
