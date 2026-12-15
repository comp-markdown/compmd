# @comp-markdown/embed-codepen

A [CompMD](https://compmd.dev/) pack: `embed-codepen`, a CodePen pen from its link. The host opens the pen's embed in its box, showing its result, with tabs for its code, 300 px tall, CodePen's own default. A host that makes the pack permissive opens it as the page draws; another asks the reader first, showing the embed's address. Until then the box shows a facade: the author's label, CodePen's name and a **Run** button. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-codepen@1"
      names: [embed-codepen]
---

:: embed-codepen[[Walkers, by Louis Hoebregts](https://codepen.io/Mamboleoo/pen/XWJPxpZ)]{url="https://codepen.io/Mamboleoo/pen/XWJPxpZ"}
```

- **`url`** is the pen's link, `https://codepen.io/USER/pen/…`, or its full page's or its details' address. Another address (a profile's) shows the fallback, and the host reports why.
- **Its fallback is the link**, with the pen's title and its author: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the pen open or not.
- **Its size** is 300 px tall, as wide as the column; `max-width` and `width` change its width.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the pen over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **Nothing of CodePen's from the pack:** no preview, title or script. The host decides when CodePen hears of the reader, and when a pen's code runs, as its embed opens.

## A host offers it

The pen is another origin's page. A host that makes the pack permissive and gives it that origin (`compmd.config.json`) opens the pen as the page draws, so CodePen sees every reader of the page:

```json
{ "packs": { "@comp-markdown/embed-codepen": { "trust": "permissive", "network": ["https://codepen.io"] } } }
```

A host that leaves the pack strict, as it is by default (unlike CompMD's players, since a pen's page runs its author's own script, which could tell the author who opened the document), asks the reader first, in the box: the embed's full address and an **Open** button, which opens it. Either way the host's page frames the pen with CodePen's own origin, and `fullscreen` for a pen that asks for it.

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

The page tests stand in for CodePen: they record every request to CodePen's addresses, check only the embeds' go out, and answer the embed's own. CodePen refuses a headless Chrome, so the real embed is to try in a browser of your own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-codepen-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-codepen@1`.
- **0.1.0:** the first version.
