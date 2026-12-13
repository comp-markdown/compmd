# @comp-markdown/embed-pdf

A [CompMD](https://compmd.dev/) pack: `embed-pdf`, a PDF the document links, as a card: what it is, its name, pages and size, a preview of its first pages that scrolls inside the card, and Expand, Open and Download. For minutes under a newsletter, a programme with a post, the slides after a talk. It draws with [pdf.js](https://mozilla.github.io/pdf.js/), in the host's strict sandbox.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-pdf@1"
      names: [embed-pdf]
---

:: embed-pdf[[The regatta's programme](./files/programme.pdf)] {src=./files/programme.pdf}
```

- **`src`** is the PDF, written as a link's address: in the document's folder, or on another site, which the reader allows first, as for an image.
- **Its fallback** is what a reader without the pack gets: write it as a link to the PDF, as above, so they can still open it. Its text titles the card (the file's name when it has none) and labels the pages for a screen reader.
- **The preview** is 320 pixels tall and scrolls; it shows the first five pages, each drawn as it comes into view, as wide as the card and sharp on the screen's pixels. A longer PDF ends with a note of how many pages are left.
- **Expand** makes the preview as tall as a whole page; **Collapse** puts it back.
- **The buttons** are icons, named on hover and for a screen reader.
- **Open** shows the PDF in the browser's own viewer, in a new tab, and **Download** saves it. The host does both, from where the PDF is (`open`, spec §7.4); a PDF on another site goes through the host's link handling.
- **A PDF that can't be had** shows the fallback, the link, and the host reports it; one pdf.js can't read shows the fallback too, and the host reports why.
- **On paper** the card prints with its first page, without the buttons.

pdf.js parses a PDF in a worker when it can. A strict frame allows no worker, so the pack hands pdf.js its parser to run in the page: a large PDF takes the frame's time while it is read, not the host page's.

## Size

`dist/embed-pdf.js` is 1.6 MB minified, 490 KB gzipped (measured 2026-12-08): pdf.js's parser and drawer, which make up nearly all of it. A host fetches it once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. It bundles pdf.js (`pdfjs-dist`, Apache 2.0); the build lists it with its licence in `dist/LICENSES.md`.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-pdf dev     # the test page, demo.comp.md in host mode, each card in a strict frame
pnpm --dir compmd-packs/embed-pdf test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-pdf lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its one component in code (`src/embed-pdf.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version, for its component's params. `cargo make release-packs` tags it `embed-pdf-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-pdf@1`.
- **0.1.0:** the first version.
