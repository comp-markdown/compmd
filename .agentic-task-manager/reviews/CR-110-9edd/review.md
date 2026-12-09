+++
id = "01a20e45-acac-730d-ad53-178648329edd"
number = 110
title = "Registry and sandbox: a fetched pack fonts load (images becomes files)"
status = "approved"
tasks = ["CMD-391"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T15:56:16Z
updated = 2026-11-24T16:58:34Z
+++

A font in a pack fetched from a registry while a document is open now loads; before, it showed its fallback.

Confirmed first, by reading the code: `resolvePacks` kept a fetched file only when it was an image type. So `images(place)` gave nothing for a `.woff2`, and the sandbox then fetched `/packs/<place>`, which nothing serves for a registry pack.

## What changed (as you decided: `images` becomes `files`)
- **`@compmd/registry`:**
  - `Resolved.images` is now `Resolved.files`. It gives a fetched pack's images and its fonts' files (woff2, woff, ttf, otf), each checked against the pack's integrity, as images were.
  - `image-types.ts` is replaced by `file-types.ts` (`fileTypeOf`, with the font types). No page or script is ever given as a blob.
- **`@compmd/sandbox`:**
  - The `packImages` option is now `packFiles`.
  - The internal `PackImages` is now `PackFiles`, with `files` instead of `images`.
  - `heldImage` is now `heldFile`.
  - Images still pass `imageOnly`, so a font blob is never shown as an image.
- **The mermaid pack's registry test app** (`compmd-packs/mermaid/test/registry-app/main.ts`) passes `packFiles`. I missed it in the first commit, and CI's lint caught it: d97b422.
- **Docs:**
  - Both READMEs' 0.11.0 notes say it breaks hosts that pass `images` or `packImages`. The README examples and `docs/vite.md` use `packFiles: (place) => resolved?.files(place)`.
  - The vite README's 0.10.0 note points to the new names.

## Tests
- The registry's `@kit/icons` fixture now declares and exports a font, `pin-sans` (`fonts/pin-sans.woff2`), used by its `pin` definition. The tarball was rebuilt with `pnpm pack`. `resolvePacks` gives its file as `font/woff2`, by the place the expanded tree names it by, and gives it again from the cache.
- New browser tests in Chrome and WebKit (`sandbox/test/fonts.test.ts`): a registry pack's font that nothing serves under `packs`, given only through `packFiles`, loads in both page modes, and a component in its box draws in it.
- The sandbox unit tests are renamed to the new names.
