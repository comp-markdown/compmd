# @comp-markdown/embed-x

A [CompMD](https://compmd.dev/) pack: `embed-x`, an X post from its link. The host opens X's embed of the post in its box, asked not to track the reader (`dnt=true`): as the page draws by default, and on the reader's confirmation where the host asks for it, showing the embed's address. Until then the box shows a facade: the author's label, X's name and a **Show the post** button. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md), decision 14.

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-x@1"
      names: [embed-x]
---

:: embed-x[[just setting up my twttr](https://x.com/jack/status/20)]{url="https://x.com/jack/status/20"}
```

- **`url`** is the post's link, `https://x.com/<user>/status/<number>`, or the same on twitter.com. Another address (a profile's, a post's picture) shows the fallback, and the host reports why.
- **Its fallback is the link**, with what the post says: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the post open or not.
- **Its height** is 600 pixels, and a post taller than that scrolls in the box: a post's height isn't known before it loads, and the host's page takes none from X's. `height` changes it (`{height=16rem}` for a post of a line or two). It is as wide as the column, up to 34rem.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the post over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **Nothing of X's from the pack:** no text, picture or script. The host decides when X hears of the reader, as the post opens.

## A host offers it

The post is another origin's page. By default a host opens it as the page draws, so X sees every reader of the page, and its page may use X's cookies where the browser lets it: a configuration (`compmd.config.json`) that doesn't list the pack gives it X's origin, as if it wrote

```json
{ "packs": { "@comp-markdown/embed-x": { "trust": "permissive", "network": ["https://platform.twitter.com"] } } }
```

A host that wants the reader asked first writes `"embeds": "confirm"`, for all of CompMD's embeds, or lists the pack strict, `{ "packs": { "@comp-markdown/embed-x": {} } }`: the box then shows the embed's full address and an **Open** button, which opens it. Either way the host's page frames the post with X's own origin and no browser feature.

## Size

`dist/embed-x.js` is 2.3 KB minified (measured 2026-12-11): the facade and X's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. The post and its embed are X's and its author's: it loads unchanged, and nothing covers it once open.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-x dev     # the test page, demo.comp.md in host mode, the pack permissive with X's embeds' origin
pnpm --dir compmd-packs/embed-x test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-x lint    # the type check
```

The page tests stand in for X: they record every request to X's addresses, check only the posts' embeds go out, and answer them.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-x-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-x@1`.
- **0.1.0:** the first version.
