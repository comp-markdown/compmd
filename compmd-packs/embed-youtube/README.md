# @comp-markdown/embed-youtube

A [CompMD](https://compmd.dev/) pack: `embed-youtube`, a YouTube video from its share link. The host opens YouTube's player, from `www.youtube-nocookie.com`, in its box, and the reader presses the player's own button to play. By default the host opens it as the page draws; a host may ask the reader first, showing the player's address. Until then the box shows a facade: the author's label, YouTube's name and a **Play** button, at the player's size. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-youtube@1"
      names: [embed-youtube]
---

:: embed-youtube[[The talk](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}
```

- **`url`** is the share link YouTube's **Share** button copies, `https://youtu.be/…`, with `?t=` for the second it starts at; or a watch page's address, `https://www.youtube.com/watch?v=…`. Another address shows the fallback, and the host reports why.
- **Its fallback is the link**, with the video's title: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the player open or not.
- **Its size** is the player's, 16:9, as wide as the column up to 40rem; `max-width` and `width` change it.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the player over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **No autoplay:** the player opens ready, and the reader plays it. The host never lets a player start on its own.
- **Nothing of YouTube's from the pack:** no title, thumbnail or script. The host decides when YouTube hears of the reader, as its player opens.

## A host offers it

The player is another origin's page. By default a host opens it as the page draws, so YouTube sees every reader of the page: a configuration (`compmd.config.json`) that doesn't list the pack gives it YouTube's origin, as if it wrote

```json
{ "packs": { "@comp-markdown/embed-youtube": { "trust": "permissive", "network": ["https://www.youtube-nocookie.com"] } } }
```

A host that wants the reader asked first writes `"embeds": "confirm"`, for all of CompMD's embeds, or lists the pack strict, `{ "packs": { "@comp-markdown/embed-youtube": {} } }`: the box then shows the player's full address and an **Open** button, which opens it. Either way the host's page frames the player with YouTube's own origin and the features a player uses, never `autoplay`.

## Size

`dist/embed-youtube.js` is 2.3 KB minified (measured 2026-12-10): the facade and YouTube's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. YouTube's player is YouTube's: the facade opens it unchanged, by its play button, and says it is YouTube's, as YouTube's API Services Terms ask (III.F.2.a, III.F.3.b, III.I.6).

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-youtube dev     # the test page, demo.comp.md in host mode, the pack permissive with YouTube's origin
pnpm --dir compmd-packs/embed-youtube test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-youtube lint    # the type check
```

The page tests stand in for YouTube: they record every request to Google's addresses, check only the players' go out, and answer the player's own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-youtube-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-youtube@1`.
- **0.1.0:** the first version.
