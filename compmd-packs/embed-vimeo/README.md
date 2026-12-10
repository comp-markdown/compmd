# @comp-markdown/embed-vimeo

A [CompMD](https://compmd.dev/) pack: `embed-vimeo`, a Vimeo video from its link. It shows a facade, the author's label, Vimeo's name and a **Play** button, at the player's size. Nothing reaches Vimeo until the reader clicks it; then the host opens Vimeo's player in its place, asked not to track the reader (`dnt=1`), and the reader presses the player's own button to play. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-vimeo@0"
      names: [embed-vimeo]
---

:: embed-vimeo[[The film](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871"}
```

- **`url`** is the video's link, `https://vimeo.com/…`, or an unlisted video's, with its key after the number, `https://vimeo.com/…/…`. Another address (a channel's) shows the fallback, and the host reports why.
- **Its fallback is the link**, with the video's title: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the player open or not.
- **Its size** is the player's, 16:9, as wide as the column up to 40rem; `max-width` and `width` change it.
- **No autoplay:** the click opens the player, and the reader plays it.
- **Nothing of Vimeo's before the click:** no title, thumbnail or script.

## A host offers it

The player is another origin's page, so a host opens it only for a pack it makes permissive and gives that origin (`compmd.config.json`):

```json
{ "packs": { "@comp-markdown/embed-vimeo": { "trust": "permissive", "network": ["https://player.vimeo.com"] } } }
```

The host's page then frames the player in the use's box on the reader's click there, with Vimeo's own origin and the features a player uses, never `autoplay`. A host that doesn't, the pack left strict, shows its notice and the link on the click instead.

## Size

`dist/embed-vimeo.js` is 2.2 KB minified (measured 2026-12-10): the facade and Vimeo's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. Vimeo's player is Vimeo's: it loads unchanged, and nothing covers it once open, as Vimeo's terms ask ([the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md#the-terms-of-the-providers)).

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-vimeo dev     # the test page, demo.comp.md in host mode, the pack permissive with Vimeo's origin
pnpm --dir compmd-packs/embed-vimeo test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-vimeo lint    # the type check
```

The page tests stand in for Vimeo: they record every request to Vimeo's addresses, check none goes out before the click, and answer the player's own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-vimeo-v<version>` and publishes it from CI (`RELEASING.md`).

- **0.1.0:** the first version.
