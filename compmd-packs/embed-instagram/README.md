# @comp-markdown/embed-instagram

A [CompMD](https://compmd.dev/) pack: `embed-instagram`, an Instagram post or reel from its link. The host opens Instagram's embed of the post in its box: as the page draws by default, and on the reader's confirmation where the host asks for it, showing the embed's address. Until then the box shows a facade: the author's label, Instagram's name and a **Show the post** button. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md), decision 14.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-instagram@1"
      names: [embed-instagram]
---

:: embed-instagram[[The world record egg](https://www.instagram.com/p/BsOGulcndj-/)]{url="https://www.instagram.com/p/BsOGulcndj-/"}
```

- **`url`** is the post's link, `https://www.instagram.com/p/<code>/`, or a reel's, `/reel/<code>/`, with its author's name before it or not. Another address (an account's, a story's) shows the fallback, and the host reports why.
- **Its fallback is the link**, with what the post shows: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the post open or not.
- **Its height** is 720 pixels, a post's picture and its first lines, and a post taller than that scrolls in the box: a post's height isn't known before it loads, and the host's page takes none from Instagram's. `height` changes it. It is as wide as the column, up to 34rem.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the post over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **Nothing of Instagram's from the pack:** no picture, caption or script. The host decides when Instagram hears of the reader, as the post opens.

## What Instagram learns of the reader

Once the post opens, the reader's browser asks Instagram for the embed page and its pictures, as for any Instagram embed: Instagram, which is Meta's, sees the reader's address, their browser, and the host's site (the referrer, its origin only), and a reader signed in to Instagram in that browser may be known to it. Before the post opens, nothing.

## A host offers it

The post is another origin's page. By default a host opens it as the page draws, so Instagram sees every reader of the page, and its page may use Instagram's cookies where the browser lets it: a configuration (`compmd.config.json`) that doesn't list the pack gives it Instagram's origin, as if it wrote

```json
{ "packs": { "@comp-markdown/embed-instagram": { "trust": "permissive", "network": ["https://www.instagram.com"] } } }
```

A host that wants the reader asked first writes `"embeds": "confirm"`, for all of CompMD's embeds, or lists the pack strict, `{ "packs": { "@comp-markdown/embed-instagram": {} } }`: the box then shows the embed's full address and an **Open** button, which opens it. Either way the host's page frames the post with Instagram's own origin and no browser feature.

## Size

`dist/embed-instagram.js` is 2.2 KB minified (measured 2026-12-11): the facade and Instagram's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. The post and its embed are Instagram's and its author's: it loads unchanged, and nothing covers it once open.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-instagram dev     # the test page, demo.comp.md in host mode, the pack permissive with Instagram's origin
pnpm --dir compmd-packs/embed-instagram test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-instagram lint    # the type check
```

The page tests stand in for Instagram: they record every request to Instagram's and Meta's addresses, check only the posts' embeds go out, and answer them.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-instagram-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-instagram@1`.
- **0.1.0:** the first version.
