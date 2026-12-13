# @comp-markdown/before-after

A [CompMD](https://compmd.dev/) pack: `before-after`, two images of one scene compared with a divider the reader drags. The image before shows on the divider's left, the image after on its right: a garden through the seasons, a room repainted, a photo retouched. It runs in the host's strict sandbox, with nothing fetched but the two images the document names.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/before-after@1"
      names: [before-after]
---

:: before-after[The harbour wall before the repairs, cracked, and after, rebuilt] {before=./images/wall-before.jpg after=./images/wall-after.jpg}
```

- **`before` and `after`** are image files, written as a link's address: in the document's folder, or on another site, which loads only once the reader allows it, as an image does. The before image gives the box its shape; the after image is drawn over it at the same size, so the two should be of one scene and shape.
- **The divider** starts halfway, or where `start` says, in percent of the width from the left (`start=20`). A reader drags it from anywhere on the picture, clicks where it should go, or focuses it and presses the arrow keys. A round grip with two small arrows on the divider says it slides.
- **Its fallback** is what a screen reader reads and what a reader without the pack gets: say what changed.
- **A file that can't be had** (missing, or not an image) shows the fallback, and the host reports it.
- **On paper** the two images print side by side, without the divider.

## Size

`dist/before-after.js` is 6 KB minified (measured 2026-12-08): the component alone, with no library. A host fetches it once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. It bundles nothing from npm.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/before-after dev     # the test page, demo.comp.md in host mode, each comparison in a strict frame
pnpm --dir compmd-packs/before-after test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/before-after lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its one component in code (`src/before-after.ts`, on `draw`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version, for its component's params. `cargo make release-packs` tags it `before-after-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/before-after@1`.
- **0.1.0:** the first version.
