# @comp-markdown/embed-spotify

A [CompMD](https://compmd.dev/) pack: `embed-spotify`, a Spotify track, album, playlist, podcast episode or show from its share link. The host opens Spotify's player in its box, and the reader presses the player's own button to play. By default the host opens it as the page draws; a host may ask the reader first, showing the player's address. Until then the box shows a facade: the author's label, Spotify's name and a **Play** button, at the player's height. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-spotify@1"
      names: [embed-spotify]
---

:: embed-spotify[[The song](https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT)]{url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"}
```

- **`url`** is the share link Spotify's **Share** copies: a track's, `https://open.spotify.com/track/…`, or an album's, a playlist's, an episode's or a show's. Another address (an artist's page) shows the fallback, and the host reports why.
- **Its fallback is the link**, with what it is: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the player open or not.
- **Its height** is the player's: 152 px for a track or an episode, a row, and 352 px for an album, a playlist or a show, with its list. It is as wide as the column, up to 40rem.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the player over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **No autoplay:** the player opens ready, and the reader plays it.
- **Nothing of Spotify's from the pack:** no title, artwork or script. The host decides when Spotify hears of the reader, as its player opens.

## A host offers it

The player is another origin's page. By default a host opens it as the page draws, so Spotify sees every reader of the page: a configuration (`compmd.config.json`) that doesn't list the pack gives it Spotify's origin, as if it wrote

```json
{ "packs": { "@comp-markdown/embed-spotify": { "trust": "permissive", "network": ["https://open.spotify.com"] } } }
```

A host that wants the reader asked first writes `"embeds": "confirm"`, for all of CompMD's embeds, or lists the pack strict, `{ "packs": { "@comp-markdown/embed-spotify": {} } }`: the box then shows the player's full address and an **Open** button, which opens it. Either way the host's page frames the player with Spotify's own origin and the features a player uses, never `autoplay`.

## Size

`dist/embed-spotify.js` is 2.2 KB minified (measured 2026-12-10): the facade and Spotify's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. Spotify's player is Spotify's, loaded as Spotify makes it: its Widget Terms ask that it be shown "without alteration" and not obfuscated. The facade before it is the pack's own, and doesn't look like Spotify's player ([the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md#the-terms-of-the-providers)).

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-spotify dev     # the test page, demo.comp.md in host mode, the pack permissive with Spotify's origin
pnpm --dir compmd-packs/embed-spotify test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-spotify lint    # the type check
```

The page tests stand in for Spotify: they record every request to Spotify's addresses, check only the players' go out, and answer the player's own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-spotify-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-spotify@1`.
- **0.1.0:** the first version.
