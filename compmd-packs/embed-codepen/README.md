# @comp-markdown/embed-codepen

A [CompMD](https://compmd.dev/) pack: `embed-codepen`, a CodePen pen from its link. It shows a facade, the author's label, CodePen's name and a **Run** button, 300 px tall, CodePen's own default. Nothing reaches CodePen until the reader clicks it; then the host opens the pen's embed in its place, showing its result, with tabs for its code. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-codepen@0"
      names: [embed-codepen]
---

:: embed-codepen[[Walkers, by Louis Hoebregts](https://codepen.io/Mamboleoo/pen/XWJPxpZ)]{url="https://codepen.io/Mamboleoo/pen/XWJPxpZ"}
```

- **`url`** is the pen's link, `https://codepen.io/USER/pen/…`, or its full page's or its details' address. Another address (a profile's) shows the fallback, and the host reports why.
- **Its fallback is the link**, with the pen's title and its author: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the pen open or not.
- **Its size** is 300 px tall, as wide as the column; `max-width` and `width` change its width.
- **Nothing of CodePen's before the click:** no preview, title or script, so a pen's code runs only when the reader asks for it.

## A host offers it

The pen is another origin's page, so a host opens it only for a pack it makes permissive and gives that origin (`compmd.config.json`):

```json
{ "packs": { "@comp-markdown/embed-codepen": { "trust": "permissive", "network": ["https://codepen.io"] } } }
```

The host's page then frames the pen in the use's box on the reader's click there, with CodePen's own origin, and `fullscreen` for a pen that asks for it. A host that doesn't, the pack left strict, shows its notice and the link on the click instead.

## Size

`dist/embed-codepen.js` is 2 KB minified (measured 2026-12-10): the facade and CodePen's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. A pen is its author's, shown by CodePen's own embed.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-codepen dev     # the test page, demo.comp.md in host mode, the pack permissive with CodePen's origin
pnpm --dir compmd-packs/embed-codepen test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-codepen lint    # the type check
```

The page tests stand in for CodePen: they record every request to CodePen's addresses, check none goes out before the click, and answer the embed's own. CodePen refuses a headless Chrome, so the real embed is to try in a browser of your own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-codepen-v<version>` and publishes it from CI (`RELEASING.md`).

- **0.1.0:** the first version.
