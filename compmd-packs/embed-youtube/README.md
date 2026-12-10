# @comp-markdown/embed-youtube

A [CompMD](https://compmd.dev/) pack: `embed-youtube`, a YouTube video from its share link. It shows a facade, the author's label, YouTube's name and a **Play** button, at the player's size. Nothing reaches YouTube until the reader clicks it; then the host opens YouTube's player, from `www.youtube-nocookie.com`, in its place, and the reader presses the player's own button to play. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-youtube@0"
      names: [embed-youtube]
---

:: embed-youtube[[The talk](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}
```

- **`url`** is the share link YouTube's **Share** button copies, `https://youtu.be/…`, with `?t=` for the second it starts at; or a watch page's address, `https://www.youtube.com/watch?v=…`. Another address shows the fallback, and the host reports why.
- **Its fallback is the link**, with the video's title: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the player open or not.
- **Its size** is the player's, 16:9, as wide as the column up to 40rem; `max-width` and `width` change it.
- **No autoplay:** the click opens the player, and the reader plays it. The host never lets a player start on its own.
- **Nothing of YouTube's before the click:** no title, thumbnail or script, so YouTube hears of no reader who didn't choose to watch.

## A host offers it

The player is another origin's page, so a host opens it only for a pack it makes permissive and gives that origin (`compmd.config.json`):

```json
{ "packs": { "@comp-markdown/embed-youtube": { "trust": "permissive", "network": ["https://www.youtube-nocookie.com"] } } }
```

The host's page then frames the player in the use's box on the reader's click there, with YouTube's own origin and the features a player uses, never `autoplay`. A host that doesn't, the pack left strict, shows its notice and the link on the click instead.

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

The page tests stand in for YouTube: they record every request to Google's addresses, check none goes out before the click, and answer the player's own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-youtube-v<version>` and publishes it from CI (`RELEASING.md`).

- **0.1.0:** the first version.
