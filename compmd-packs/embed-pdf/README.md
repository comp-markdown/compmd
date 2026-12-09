# @comp-markdown/embed-pdf

A [CompMD](https://compmd.dev/) pack: `embed-pdf`, a PDF the document links, drawn in place a page at a time, with Previous and Next and the page's number. For minutes under a newsletter, a programme with a post, the slides after a talk. It draws with [pdf.js](https://mozilla.github.io/pdf.js/), in the host's strict sandbox.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

:: embed-pdf[[The regatta's programme](./files/programme.pdf)] {src=./files/programme.pdf}
```

- **`src`** is the PDF, written as a link's address: in the document's folder, or on another site, which the reader allows first, as for an image.
- **`page`** is the page it opens at, counted from 1 (the first by default; a page past the end opens the last).
- **Its fallback** is what a reader without the pack gets: write it as a link to the PDF, as above, so they can still open it. It labels the viewer for a screen reader, with the page shown.
- **Previous and Next** turn the pages; a one-page PDF has no buttons. Each page is drawn as wide as the column, sharp on the screen's pixels.
- **A PDF that can't be had** shows the fallback, the link, and the host reports it; one pdf.js can't read shows the fallback too, and the host reports why.
- **On paper** the page shown prints, without the buttons.

pdf.js parses a PDF in a worker when it can. A strict frame allows no worker, so the pack hands pdf.js its parser to run in the page: a large PDF takes the frame's time while it is read, not the host page's.

## Size

`dist/embed-pdf.js` is 1.6 MB minified, 490 KB gzipped (measured 2026-12-08): pdf.js's parser and drawer, which make up nearly all of it. A host fetches it once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. It bundles pdf.js (`pdfjs-dist`, Apache 2.0); the build lists it with its licence in `dist/LICENSES.md`.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-pdf dev     # the test page, demo.comp.md in host mode, each viewer in a strict frame
pnpm --dir compmd-packs/embed-pdf test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-pdf lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its one component in code (`src/embed-pdf.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version, for its component's params. `cargo make release-packs` tags it `embed-pdf-v<version>` and publishes it from CI (`RELEASING.md`).

- **0.1.0:** the first version.
