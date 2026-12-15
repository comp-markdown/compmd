# @comp-markdown/embed-vimeo

A [CompMD](https://compmd.dev/) pack: `embed-vimeo`, a Vimeo video from its link. The host opens Vimeo's player in its box, asked not to track the reader (`dnt=1`), and the reader presses the player's own button to play. By default the host opens it as the page draws; a host may ask the reader first, showing the player's address. Until then the box shows a facade: the author's label, Vimeo's name and a **Play** button, at the player's size. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-vimeo@1"
      names: [embed-vimeo]
---

:: embed-vimeo[[The film](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871"}
```

- **`url`** is the video's link, `https://vimeo.com/…`, or an unlisted video's, with its key after the number, `https://vimeo.com/…/…`. Another address (a channel's) shows the fallback, and the host reports why.
- **Its fallback is the link**, with the video's title: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the player open or not.
- **Its size** is the player's, 16:9, as wide as the column up to 40rem; `max-width` and `width` change it.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the player over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **No autoplay:** the player opens ready, and the reader plays it.
- **Nothing of Vimeo's from the pack:** no title, thumbnail or script. The host decides when Vimeo hears of the reader, as its player opens.
- **Only on a secure page:** Vimeo's player plays only in a secure context, and a frame is one only when the page around it is: an `https:` page, or `localhost`. Under a plain `http:` page of another name, a dev server opened from another machine, the player draws but says "Unable to play video. Please try again in a supported browser" (checked in Chrome, 2026-12-10).

## A host offers it

The player is another origin's page. By default a host opens it as the page draws, so Vimeo sees every reader of the page: a configuration (`compmd.config.json`) that doesn't list the pack gives it Vimeo's origin, as if it wrote

```json
{ "packs": { "@comp-markdown/embed-vimeo": { "trust": "permissive", "network": ["https://player.vimeo.com"] } } }
```

A host that wants the reader asked first writes `"embeds": "confirm"`, for all of CompMD's embeds, or lists the pack strict, `{ "packs": { "@comp-markdown/embed-vimeo": {} } }`: the box then shows the player's full address and an **Open** button, which opens it. Either way the host's page frames the player with Vimeo's own origin and the features a player uses, never `autoplay`.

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

The page tests stand in for Vimeo: they record every request to Vimeo's addresses, check only the players' go out, and answer the player's own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-vimeo-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-vimeo@1`.
- **0.1.0:** the first version.
