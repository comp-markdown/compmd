# @comp-markdown/excalidraw

A [CompMD](https://compmd.dev/) pack: `excalidraw`, a drawing the reader draws in the document, with [Excalidraw](https://excalidraw.com/): a garden plan, a sketch from a meeting, a floor plan. The drawing is a `.excalidraw` file beside the document, which opens in Excalidraw's own app too. It draws in the host's strict sandbox.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/excalidraw@1"
      names: [excalidraw]
---

:: excalidraw[Garden plan: the beds, the shed and the path] {src=./files/garden-plan.excalidraw}
```

- **`src`** is the drawing's file, in the document's folder. It is a file the component writes (a writable file param, spec §7.4): where the host writes the reader's files, as an editor's preview does, the drawing saves as the reader draws, once they pause, and the first stroke creates a file not there yet. Elsewhere, as on a website, the reader sees the drawing as it was saved, and can pan and zoom it.
- **`read-only=true`** shows a drawing that is done without Excalidraw's tools, and never saves it, even where the host writes.
- **Its fallback** is what a reader without the pack reads: write it as a line saying what the drawing shows. Its text names the drawing for a screen reader.
- **The box** is `30rem` tall unless the use gives it another height (`{height=20rem}`), and its Expand button shows the drawing over the whole window.
- **A save the host refuses** (before the reader's first click, touch or key; past the file's 25 MB cap) is said in the box, and the drawing is kept until the next save.
- **A file someone else changed** replaces the drawing, outside Excalidraw's undo history.
- **What Excalidraw offers** besides drawing is there, except what opens, saves or downloads a file of the reader's, which a strict frame can't do and the drawing's own file replaces, and its AI features. The theme follows the page.
- **Text in Chinese, Japanese or Korean** is drawn with the reader's own fonts: Excalidraw's font for them is 13 MB, and isn't bundled.

## Size

`dist/excalidraw.js` is 8.4 MB minified, 2.8 MB gzipped (measured 2026-12-19): Excalidraw and its Latin fonts, which a strict frame can only have from the module (a frame fetches no font). React comes from the frames, shared with any other pack that uses it. A host fetches the module once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. It bundles Excalidraw (MIT) and what it uses; the build lists them with their licences in `dist/LICENSES.md`. The fonts it bundles are under their own licences, the SIL Open Font License 1.1 and the MIT License: [`FONTS.md`](FONTS.md) lists them with their copyright notices.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/excalidraw dev     # the test page, demo.comp.md in host mode, each drawing in a strict frame
pnpm --dir compmd-packs/excalidraw test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/excalidraw lint    # the type check
```

The test page keeps the drawings' saves in its memory, so its drawings are editable and saving can be tried; nothing is written to `files/`.

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its one component in code (`src/excalidraw.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version, for its component's params. `cargo make release-packs` tags it `excalidraw-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** the first version, for CompMD 1.2, whose writable file params it uses.
