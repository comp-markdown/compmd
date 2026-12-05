# @comp-markdown/qr-code

A [CompMD](https://compmd.dev/) pack: `qr-code`, a link on paper. A QR code of an address or any text, for a newsletter, a poster or a slide, which a phone's camera follows. It is drawn as SVG by [`qrcode`](https://github.com/soldair/node-qrcode) 1.5.4, so it prints sharp at any size, and runs in the host's strict sandbox, with nothing fetched.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/qr-code@0"
      names: [qr-code]
---

:: qr-code[[compmd.dev](https://compmd.dev/)] {value="https://compmd.dev/"}
```

- **`value`** is what the code holds: an address, or any text (a contact card, a Wi-Fi network), computed from the document's data if you like: `{value=("https://example.com/events/" + md.doc.event)}`.
- **Its fallback is the link itself**: what a reader without the pack, a plain Markdown reader and a screen reader get. Write the link there, as above.
- **Its size** is 12rem by default, square; `width` sizes it (`width=7rem`), and in a box with a `height` it is as large as fits, placed by `object-position`.
- **Dark on white** in either colour scheme, with the empty margin around it that scanners need: many scanners don't read a code inverted.
- **`level`**, `L`, `M` (the default), `Q` or `H`, is how much of the code may be damaged or covered and still read, about 7, 15, 25 or 30%; a higher level makes a denser code.
- **A value too long for a code**, more than about 2,000 characters at `M`, shows the fallback, and the host reports why as W118.
- **On paper** it prints as itself, as it is for.

## Size

`dist/qr-code.js` is 27 KB minified (measured 2026-12-05): the component with `qrcode`'s encoder and `dijkstrajs`, which it uses to pack the text. A host fetches it once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles from npm: `qrcode` (MIT) and `dijkstrajs` (MIT).

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/qr-code dev     # the test page, demo.comp.md in host mode, each code in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/qr-code test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/qr-code lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/qr-code.ts`, on `draw`), its signature, `demo.comp.md` and its tests.

## Releases

The pack has its own version, for its component's params and forms. `cargo make release-packs` tags it `qr-code-v<version>` and publishes it from CI (`RELEASING.md`).

- **0.1.0:** the first version.
