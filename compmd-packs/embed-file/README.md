# @comp-markdown/embed-file

A [CompMD](https://compmd.dev/) pack: `embed-file`, a file the document links, shown as an attachment: what it is, its name, kind and size, and a Download button. For minutes under a newsletter, a budget with a post, the slides after a talk. It runs in the host's strict sandbox and never reads the file: it gets the file's details, and the host offers the file itself.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-file@1"
      names: [embed-file]
---

:: embed-file[[The club's budget, as a spreadsheet](./files/budget.csv)] {src=./files/budget.csv}
```

- **`src`** is the file, written as a link's address: in the document's folder, or on another site, which the reader allows first, as for an image.
- **Its fallback** is what a reader without the pack gets: write it as a link to the file, as above, so they can still have it. Its text titles the card; without text, the file's name does.
- **The card** shows the file's name, its kind (PDF, Spreadsheet, Document, Image, …, or its extension) and its size, written in the box's language. The size is left out when the host can't tell it: a server that gives no length, or one that compresses the file, as GitHub Pages does text files, whose length isn't the file's.
- **Download** offers the reader the file, as the browser offers a download. The host saves it from where it is, only on the reader's click: the component can't make the reader save anything, and has no copy of the file to give.
- **Any size:** the file isn't read, so no size cap applies to it.
- **A file that can't be had** shows the fallback, the link, and the host reports it.
- **On paper** the card prints without its button.

## Size

`dist/embed-file.js` is 4 KB minified (measured 2026-12-08): the component alone, with no library. A host fetches it once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. It bundles nothing from npm.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-file dev     # the test page, demo.comp.md in host mode, each card in a strict frame
pnpm --dir compmd-packs/embed-file test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-file lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its one component in code (`src/embed-file.ts`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version, for its component's params. `cargo make release-packs` tags it `embed-file-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-file@1`.
- **0.1.0:** the first version.
